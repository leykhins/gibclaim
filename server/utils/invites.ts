import type { SupabaseClient, User } from '@supabase/supabase-js'

/** Where the invite email's link lands: the page where people set their name and password. */
export function inviteRedirectUrl(): string {
  const siteUrl = useRuntimeConfig().public.siteUrl || 'https://claims.gibraltar.ca'
  return `${siteUrl.replace(/\/$/, '')}/signup`
}

/** Invited, but the link was never opened (or it expired before they got to it). */
export const isPendingInvite = (user: User): boolean =>
  !!user.invited_at && !user.email_confirmed_at

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Why this email can't be given a new account, in words an admin can act on,
 * or null when nobody has it yet. Checks the profile table and the sign-in
 * account so the message says what to do instead (resend, reactivate, etc.).
 */
export async function describeExistingAccount(admin: SupabaseClient, email: string): Promise<string | null> {
  // ilike for a case-insensitive match; escape its wildcards so they match literally
  const pattern = email.replace(/[\\%_]/g, c => `\\${c}`)
  const { data: profile, error } = await admin
    .from('users')
    .select('id, first_name, last_name, deactivated_at')
    .ilike('email', pattern)
    .limit(1)
    .maybeSingle()
  if (error) {
    throw createError({ statusCode: 500, statusMessage: 'Could not check for an existing account' })
  }
  if (!profile) return null

  const name = [profile.first_name, profile.last_name].filter(Boolean).join(' ')
  const who = name ? `${name} (${email})` : email

  if (profile.deactivated_at) {
    return `${who} already has an account, but it's deactivated. Reactivate them on the Users page instead.`
  }

  const { data } = await admin.auth.admin.getUserById(profile.id)
  const user = data?.user
  if (user && isPendingInvite(user)) {
    return `${who} has already been invited but hasn't accepted yet. Use "Resend invite" on the Users page to send a new link.`
  }
  if (user && !user.email_confirmed_at) {
    return `${who} signed up but never confirmed their email. Delete that account on the Users page, then invite them again.`
  }
  return `${who} already has an account. If they can't sign in, use "Change password" or ask them to use "Forgot password" on the login page.`
}

/** A Supabase Auth error from creating or inviting an account, as a message an admin can act on. */
export function describeAuthError(error: { code?: string, status?: number, message: string }, email: string): string {
  switch (error.code) {
    case 'email_exists':
    case 'user_already_exists':
      return `${email} already has an account.`
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return `Too many emails sent in a short time. Wait a few minutes, then try ${email} again.`
    case 'email_address_invalid':
      return `${email} isn't an email address Supabase will send to. Check it for typos.`
    case 'weak_password':
      return `That password is too weak: ${error.message}`
  }
  if (error.status === 429) return `Too many requests. Wait a few minutes, then try ${email} again.`
  return `Could not add ${email}: ${error.message}`
}

/** Every auth account, walking the admin API's pages. */
export async function listAllAuthUsers(admin: SupabaseClient): Promise<User[]> {
  const perPage = 1000
  const all: User[] = []
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage })
    if (error) throw createError({ statusCode: 500, statusMessage: 'Could not load accounts' })
    all.push(...data.users)
    if (data.users.length < perPage) return all
  }
}
