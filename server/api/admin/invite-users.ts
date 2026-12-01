/**
 * Admins invite people by email. Supabase sends the invite; the
 * handle_new_user() trigger creates their users row (role employee), and
 * they fill in their name on the signup page.
 *
 * Each email gets its own result, so one bad address doesn't hide the rest,
 * and anyone who already has an account gets a message saying what to do.
 */

const MAX_INVITES = 50

type Result = { email: string, success: boolean, message?: string, error?: string }

export default defineEventHandler(async (event) => {
  await requireCaller(event, ['admin'])

  const body = await readBody<{ users?: Array<{ email?: unknown }> }>(event)
  if (!Array.isArray(body?.users) || body.users.length === 0) {
    throw createError({ statusCode: 400, statusMessage: 'Add at least one email address' })
  }
  if (body.users.length > MAX_INVITES) {
    throw createError({ statusCode: 400, statusMessage: `At most ${MAX_INVITES} invitations at once` })
  }

  const redirectTo = inviteRedirectUrl()
  const admin = useSupabaseAdmin()
  const results: Result[] = []
  const seen = new Set<string>()
  let sent = 0

  // One at a time, spaced out, to stay inside Supabase's email rate limit.
  for (const user of body.users) {
    const email = typeof user?.email === 'string' ? user.email.trim().toLowerCase() : ''
    if (!EMAIL_PATTERN.test(email)) {
      results.push({ email, success: false, error: email ? `${email} isn't a valid email address.` : 'An email address is blank.' })
      continue
    }
    if (seen.has(email)) {
      results.push({ email, success: false, error: `${email} is in the list more than once. Only one invite was sent.` })
      continue
    }
    seen.add(email)

    const existing = await describeExistingAccount(admin, email)
    if (existing) {
      results.push({ email, success: false, error: existing })
      continue
    }

    if (sent > 0) await new Promise(resolve => setTimeout(resolve, 500))
    const { error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo })
    if (error) {
      results.push({ email, success: false, error: describeAuthError(error, email) })
    } else {
      sent++
      results.push({ email, success: true, message: 'Invitation sent' })
    }
  }

  return {
    success: sent > 0,
    sent,
    total: body.users.length,
    results,
  }
})
