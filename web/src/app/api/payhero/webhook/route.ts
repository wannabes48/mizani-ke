import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: Request) {
  try {
    const payload = await request.json()
    console.log("Payhero Webhook Received:", JSON.stringify(payload, null, 2))

    // Check if it's a successful payment
    // Payhero format: payload.response.ResultCode == 0
    const result = payload.response
    if (!result || result.ResultCode !== 0) {
      console.log("Payment failed or invalid payload, ignoring.")
      return NextResponse.json({ received: true })
    }

    const amount = result.Amount * 100 // Convert KES to KES cents
    const mpesaCode = result.MpesaReceiptNumber
    let phone = result.PhoneNumber
    const externalRef = payload.external_reference // Passed in STK push

    // Format phone back to +254 for DB matching if needed
    if (phone.startsWith('254')) phone = '+' + phone
    else if (phone.startsWith('0')) phone = '+254' + phone.slice(1)

    // Init Supabase admin client (to bypass RLS for webhooks)
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    let orgId = null
    let eventId = null

    // 1. Try to match external reference to a collection event
    if (externalRef && externalRef.length > 20) {
      // Looks like a UUID
      const { data: evt } = await supabase
        .from('collection_events')
        .select('id, seller_org_id')
        .eq('id', externalRef)
        .single()
        
      if (evt) {
        eventId = evt.id
        orgId = evt.seller_org_id
      }
    }

    // 2. If no event match, try to match phone number to an organization
    if (!orgId) {
      const { data: org } = await supabase
        .from('organizations')
        .select('id')
        .eq('contact_phone', phone)
        .eq('org_type', 'aggregator')
        .single()
        
      if (org) {
        orgId = org.id
      }
    }

    // 3. Write to ledger
    const { error: ledgerErr } = await supabase
      .from('ledger_transactions')
      .insert({
        organization_id: orgId, // Can be null if orphaned
        collection_event_id: eventId,
        direction: 'credit',
        amount: amount,
        source: 'mpesa',
        external_reference: mpesaCode
      })

    if (ledgerErr) {
      console.error("Ledger Insert Error:", ledgerErr)
      return NextResponse.json({ error: "Failed to write ledger" }, { status: 500 })
    }

    // 4. Update Event Status and trigger Score recalculation
    if (eventId) {
      await supabase.from('collection_events').update({ status: 'verified' }).eq('id', eventId)
    }

    if (orgId) {
      try {
        await fetch(`http://127.0.0.1:8000/score/${orgId}`, { method: 'POST' })
      } catch (e) {
        console.warn("Failed to trigger score calculation from webhook:", e)
      }
    }

    return NextResponse.json({ success: true })

  } catch (err: any) {
    console.error("Webhook Exception:", err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
