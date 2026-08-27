import { NextResponse } from 'next/server'

const PAYHERO_API_URL = 'https://backend.payhero.co.ke/api/v2/payments'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { amount, phone, reference, collection_event_id } = body

    if (!amount || !phone) {
      return NextResponse.json({ error: "Amount and phone are required" }, { status: 400 })
    }

    // Format phone to 07XXXXXX or 01XXXXXX
    let formattedPhone = phone.trim()
    if (formattedPhone.startsWith('+254')) formattedPhone = '0' + formattedPhone.slice(4)
    else if (formattedPhone.startsWith('254')) formattedPhone = '0' + formattedPhone.slice(3)

    const payload = {
      amount: amount,
      phone_number: formattedPhone,
      channel_id: parseInt(process.env.PAYHERO_ACCOUNT_ID || '0', 10),
      provider: "m-pesa",
      external_reference: reference || collection_event_id || `MZN-${Date.now()}`,
      callback_url: process.env.PAYHERO_WEBHOOK_URL
    }

    const response = await fetch(PAYHERO_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': process.env.PAYHERO_AUTH_TOKEN || ''
      },
      body: JSON.stringify(payload)
    })

    const data = await response.json()

    if (!response.ok) {
      console.error("Payhero Error:", data)
      return NextResponse.json({ error: "Payment initiation failed", details: data }, { status: response.status })
    }

    return NextResponse.json({ success: true, data })

  } catch (err: any) {
    console.error("STK Push Exception:", err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
