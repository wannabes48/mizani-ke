import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: Request) {
  try {
    const { phone } = await request.json()
    if (!phone) return NextResponse.json({ error: 'Phone is required' }, { status: 400 })

    // Generate 6-digit OTP
    const code = Math.floor(100000 + Math.random() * 900000).toString()

    // 1. Send OTP via HttpSMS
    const apiKey = process.env.HTTPSMS_API_KEY
    if (!apiKey) {
      console.warn("HTTPSMS_API_KEY not set. Check server console for OTP.")
      console.log(`[DEV OTP] Code for ${phone}: ${code}`)
    } else {
      const fromNumber = process.env.HTTPSMS_FROM_NUMBER
      if (!fromNumber) {
        console.error("HTTPSMS_FROM_NUMBER is not set in environment variables.")
        return NextResponse.json({ error: 'Server misconfiguration: missing sender number.' }, { status: 500 })
      }

      const smsRes = await fetch('https://api.httpsms.com/v1/messages/send', {
        method: 'POST',
        headers: {
          'x-api-key': apiKey,
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          content: `Your Mizani verification code is: ${code}`,
          from: fromNumber,
          to: phone
        })
      })

      if (!smsRes.ok) {
        const err = await smsRes.text()
        console.error("HttpSMS Error:", err)
        return NextResponse.json({ error: 'Failed to send SMS' }, { status: 500 })
      }
    }

    // 2. Prep Supabase Admin Client
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const email = `user_${phone.replace('+', '')}@mizani.ke`

    // 3. Try creating user
    const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: code,
      email_confirm: true
    })

    if (createError && (
      createError.code === 'email_exists' || 
      createError.code === 'user_already_exists' ||
      String(createError.message).includes('registered')
    )) {
      // User exists, find them and update their password
      let existingUserId = null;

      // 1. Check public.users first (fastest and most reliable)
      const { data: dbUser } = await supabaseAdmin.from('users').select('id').eq('phone_number', phone).single()
      if (dbUser) {
        existingUserId = dbUser.id
      } else {
        // 2. Fallback to listing auth users (if they aborted onboarding)
        const { data: usersData } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 })
        const existingUser = usersData?.users?.find(u => u.email === email)
        if (existingUser) existingUserId = existingUser.id
      }
      
      if (existingUserId) {
        const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
          existingUserId, 
          { password: code }
        )
        if (updateError) {
          console.error("Failed to update user password:", updateError)
          return NextResponse.json({ error: 'Failed to prep login' }, { status: 500 })
        }
      } else {
        console.error("User exists but could not find ID to update password.")
        return NextResponse.json({ error: 'Failed to prep login: User ID not found' }, { status: 500 })
      }
    } else if (createError) {
      console.error("Failed to create user:", createError)
      return NextResponse.json({ error: 'Failed to prep login' }, { status: 500 })
    }

    return NextResponse.json({ success: true })

  } catch (err: any) {
    console.error("Send OTP Error:", err)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
