import { NextResponse } from 'next/server'
import { v2 as cloudinary } from 'cloudinary'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { paramsToSign } = body

    if (!process.env.CLOUDINARY_API_SECRET) {
      return NextResponse.json({ error: 'Missing CLOUDINARY_API_SECRET in environment' }, { status: 500 })
    }

    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      process.env.CLOUDINARY_API_SECRET
    )

    return NextResponse.json({ signature })
  } catch (error: any) {
    console.error('Error generating signature:', error)
    return NextResponse.json({ error: 'Failed to generate signature' }, { status: 500 })
  }
}
