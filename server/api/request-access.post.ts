import { Resend } from 'resend'

/**
 * "Request access" from the login page. Anyone can call it (they have no
 * account yet), so it only ever emails the active admins, with the
 * requester's details escaped, and is rate limited.
 *
 * The answer is the same whether or not the email already has an account, so
 * it can't be used to find out who has one. The admins' email says instead.
 */

const MAX_NAME = 100
const MAX_NOTE = 1000
const PER_IP_PER_HOUR = 3
const ALL_PER_HOUR = 30
const HOUR = 60 * 60 * 1000

// In memory, so it resets when the server instance does. Enough to stop a
// careless loop flooding the admins' inboxes.
const recent: Array<{ ip: string, email: string, at: number }> = []

const text = (value: unknown, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''

export default defineEventHandler(async (event) => {
  const body = await readBody<Record<string, unknown>>(event)

  const ok = { message: 'Thanks. Your request has been sent to the GibClaim admins, who will email you an invite if approved.' }

  // Hidden field people never see; bots that fill every field get a quiet "ok"
  if (text(body?.website, 200)) return ok

  const name = text(body?.name, MAX_NAME)
  const email = text(body?.email, 254).toLowerCase()
  const note = text(body?.note, MAX_NOTE)
  if (!name) {
    throw createError({ statusCode: 400, statusMessage: 'Enter your name.' })
  }
  if (!EMAIL_PATTERN.test(email)) {
    throw createError({ statusCode: 400, statusMessage: 'Enter a valid email address.' })
  }

  const now = Date.now()
  while (recent.length && now - recent[0].at > HOUR) recent.shift()
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (recent.some(r => r.email === email)) return ok // already sent this hour
  if (recent.filter(r => r.ip === ip).length >= PER_IP_PER_HOUR || recent.length >= ALL_PER_HOUR) {
    throw createError({ statusCode: 429, statusMessage: 'Too many requests. Please try again in an hour.' })
  }

  const admin = useSupabaseAdmin()
  const { data: admins, error } = await admin
    .from('users')
    .select('email, first_name')
    .eq('role', 'admin')
    .is('deactivated_at', null)
  if (error || !admins?.length) {
    console.error('Request access: no admins to email', error?.message)
    throw createError({ statusCode: 500, statusMessage: 'Your request could not be sent. Please contact your manager instead.' })
  }

  const existing = await describeExistingAccount(admin, email).catch(() => null)

  const config = useRuntimeConfig()
  const siteUrl = (config.public.siteUrl || 'https://claims.gibraltar.ca').replace(/\/$/, '')
  const html = `
  <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
    <h2 style="color: #2563eb;">GibClaim access request</h2>
    <p>Someone has asked for access to GibClaim from the login page.</p>
    <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
      <p><strong>Name:</strong> ${escapeHtml(name)}</p>
      <p><strong>Email:</strong> ${escapeHtml(email)}</p>
      ${note ? `<p><strong>Message:</strong><br>${escapeHtml(note).replace(/\n/g, '<br>')}</p>` : ''}
    </div>
    ${existing ? `
    <div style="background-color: #fef3c7; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #d97706;">
      <p>${escapeHtml(existing)}</p>
    </div>` : ''}
    <p>If they should have access, invite them from the <a href="${siteUrl}/a/users">Users page</a>. Otherwise you can ignore this email; nothing else happens.</p>
    <div style="margin-top: 30px; font-size: 12px; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 15px;">
      <p>This is an automated notification from the GibClaim System. Check who this is before inviting them.</p>
    </div>
  </div>`

  const resend = new Resend(config.resendApiKey)
  const { error: sendError } = await resend.emails.send({
    from: `GibClaim <${config.emailFrom}>`,
    to: admins.map(a => a.email),
    replyTo: email,
    subject: `Access request: ${name.replace(/[\r\n]+/g, ' ')}`,
    html,
  })
  if (sendError) {
    console.error('Request access: Resend failed', sendError.message)
    throw createError({ statusCode: 502, statusMessage: 'Your request could not be sent. Please try again later.' })
  }

  recent.push({ ip, email, at: now })
  return ok
})
