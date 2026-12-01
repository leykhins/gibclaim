/**
 * Creates an account with a password the admin chooses, for people who
 * can't use an invite email. The account is confirmed straight away, and the
 * handle_new_user() trigger creates their users row; this then sets the role.
 */

const ROLES = ['employee', 'admin', 'manager', 'accounting', 'reviewer']
const MIN_PASSWORD = 6

const text = (value: unknown) => typeof value === 'string' ? value.trim() : ''

export default defineEventHandler(async (event) => {
  await requireCaller(event, ['admin'])

  const body = await readBody<Record<string, unknown>>(event)
  const email = text(body?.email).toLowerCase()
  const password = typeof body?.password === 'string' ? body.password : ''
  const firstName = text(body?.first_name)
  const lastName = text(body?.last_name)
  const role = text(body?.role) || 'employee'

  if (!EMAIL_PATTERN.test(email)) {
    throw createError({ statusCode: 400, statusMessage: email ? `${email} isn't a valid email address.` : 'Email is required.' })
  }
  if (password.length < MIN_PASSWORD) {
    throw createError({ statusCode: 400, statusMessage: `Password must be at least ${MIN_PASSWORD} characters.` })
  }
  if (!ROLES.includes(role)) {
    throw createError({ statusCode: 400, statusMessage: `Unknown role: ${role}` })
  }

  const admin = useSupabaseAdmin()

  const existing = await describeExistingAccount(admin, email)
  if (existing) {
    throw createError({ statusCode: 409, statusMessage: existing })
  }

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { first_name: firstName, last_name: lastName },
  })
  if (error || !data?.user) {
    const status = error?.code === 'email_exists' || error?.code === 'user_already_exists' ? 409
      : error?.code === 'weak_password' ? 400
      : 502
    throw createError({
      statusCode: status,
      statusMessage: error ? describeAuthError(error, email) : `Could not add ${email}.`,
    })
  }

  if (role !== 'employee') {
    const { error: roleError } = await admin.from('users').update({ role }).eq('id', data.user.id)
    if (roleError) {
      throw createError({
        statusCode: 500,
        statusMessage: `${email} was added as an employee, but their role could not be set to ${role}. Edit them to change it.`,
      })
    }
  }

  return { id: data.user.id, email }
})
