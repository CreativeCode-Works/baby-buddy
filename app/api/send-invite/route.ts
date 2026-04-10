import { NextRequest, NextResponse } from 'next/server'

const RESEND_API_KEY = process.env.RESEND_API_KEY

export async function POST(request: NextRequest) {
  try {
    const { email, inviterName, inviterEmail, inviteId } = await request.json()

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }

    if (!RESEND_API_KEY) {
      console.error('RESEND_API_KEY not configured')
      // Still save invite to Firestore even without email
      return NextResponse.json({ success: true, emailSent: false, message: 'Invite saved (email not configured)' })
    }

    const signUpUrl = inviteId
      ? `https://babybuddy.creativecode.works/auth/accept?inviteId=${encodeURIComponent(inviteId)}&email=${encodeURIComponent(email)}`
      : 'https://babybuddy.creativecode.works/auth'

    const emailHtml = `
      <div style="font-family: 'Nunito', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px; background: linear-gradient(135deg, #FFE5EC 0%, #FFF1E6 50%, #E8F1FF 100%);">
        <div style="text-align: center; margin-bottom: 30px;">
          <img src="https://babybuddy.creativecode.works/baby-buddy-logo.png" alt="Baby Buddy" width="96" height="96" style="border-radius: 50%; box-shadow: 0 6px 16px -4px rgba(244, 114, 182, 0.3); display: inline-block;" />
          <h1 style="color: #DB2777; margin: 16px 0 0; font-size: 32px; font-weight: 700; letter-spacing: -0.02em;">Baby Buddy</h1>
        </div>

        <div style="background: #FFFFFF; border-radius: 32px; padding: 36px; color: #831843; box-shadow: 0 4px 6px -1px rgba(244, 114, 182, 0.05), 0 20px 40px -10px rgba(244, 114, 182, 0.15);">
          <h2 style="color: #DB2777; margin-top: 0; font-size: 24px; font-weight: 700;">You're Invited! 💖</h2>

          <p style="line-height: 1.7; color: #831843; font-size: 16px;">
            <strong style="color: #DB2777;">${inviterName || inviterEmail}</strong> has invited you to join their family on Baby Buddy — a sweet little app for tracking feedings, sleep, diapers, and all the small moments together. ✨
          </p>

          <div style="text-align: center; margin: 32px 0;">
            <a href="${signUpUrl}"
               style="display: inline-block; background: linear-gradient(135deg, #F472B6 0%, #FB923C 100%); color: white; text-decoration: none; padding: 16px 32px; border-radius: 9999px; font-weight: 700; font-size: 16px; box-shadow: 0 6px 16px -4px rgba(244, 114, 182, 0.4);">
              Join Baby Buddy →
            </a>
          </div>

          <p style="color: #DB7DAB; font-size: 14px; line-height: 1.6; margin-bottom: 0;">
            Once you tap the button, you'll set a quick password and join the family right away. No forms, no fuss. 🌷
          </p>
        </div>

        <p style="text-align: center; color: #DB7DAB; font-size: 12px; margin-top: 24px; font-weight: 600;">
          Baby Buddy — Track your baby's activities together
        </p>
      </div>
    `

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Baby Buddy <noreply@creativecode.works>',
        to: email,
        subject: `${inviterName || 'Someone'} invited you to Baby Buddy`,
        html: emailHtml,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      console.error('Resend API error:', data)
      return NextResponse.json({ success: true, emailSent: false, error: data.message })
    }

    return NextResponse.json({ success: true, emailSent: true, id: data.id })
  } catch (error) {
    console.error('Send invite error:', error)
    return NextResponse.json({ error: 'Failed to send invite' }, { status: 500 })
  }
}
