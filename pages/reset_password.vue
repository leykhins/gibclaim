<template>
  <div class="flex flex-col items-center justify-center min-h-screen p-4">
    <Card class="w-full max-w-md">
      <CardHeader>
        <img src="/gibraltar_construction_logo.svg" alt="Gibraltar Construction Logo" width="60%" height="auto" class="mx-auto mb-3" />
        <CardTitle class="text-center">Update Password</CardTitle>
        <CardDescription class="text-center">
          Set a new password for your account
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div v-if="state === 'checking'" class="flex justify-center py-6">
          <Loader2 class="h-6 w-6 animate-spin text-muted-foreground" />
        </div>

        <div v-else-if="state === 'invalid'" class="space-y-4">
          <Alert variant="destructive">
            <AlertCircle class="h-4 w-4" />
            <AlertTitle>This link can't be used</AlertTitle>
            <AlertDescription>{{ error }}</AlertDescription>
          </Alert>
          <NuxtLink to="/request_password_reset" class="block">
            <Button class="w-full">Send a new reset link</Button>
          </NuxtLink>
        </div>

        <Alert v-else-if="state === 'done'" variant="default">
          <CheckCircle class="h-4 w-4" />
          <AlertTitle>Password updated</AlertTitle>
          <AlertDescription>Your password has been changed. Taking you to GibClaim...</AlertDescription>
        </Alert>

        <form v-else @submit.prevent="handleUpdatePassword" class="space-y-4">
          <div class="space-y-2">
            <Label for="password">New Password</Label>
            <Input
              id="password"
              v-model="password"
              type="password"
              autocomplete="new-password"
              placeholder="••••••••"
              required
            />
          </div>

          <div class="space-y-2">
            <Label for="confirmPassword">Confirm Password</Label>
            <Input
              id="confirmPassword"
              v-model="confirmPassword"
              type="password"
              autocomplete="new-password"
              placeholder="••••••••"
              required
            />
          </div>

          <Alert v-if="error" variant="destructive">
            <AlertCircle class="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{{ error }}</AlertDescription>
          </Alert>

          <Button type="submit" class="w-full" :disabled="loading">
            <Loader2 v-if="loading" class="mr-2 h-4 w-4 animate-spin" />
            Update Password
          </Button>
        </form>
      </CardContent>
      <CardFooter>
        <NuxtLink to="/">
          <Button variant="link" class="p-0">Back to Login</Button>
        </NuxtLink>
      </CardFooter>
    </Card>
  </div>
</template>

<script setup>
/**
 * Where the reset email's link lands. Three kinds of link can arrive:
 *
 * - ?token_hash=...&type=recovery (the current email template). The token is
 *   only redeemed when they submit the form, so it works on any device or
 *   browser, and email link scanners that open the page don't use it up.
 * - ?code=... (emails sent with the old template). Supabase's client swaps it
 *   for a session on load, but only in the browser that asked for the reset.
 * - #access_token=... (older implicit-flow links).
 */
import { Loader2, AlertCircle, CheckCircle } from 'lucide-vue-next'

definePageMeta({
  title: 'Reset Password'
})

const client = useSupabaseClient()

const password = ref('')
const confirmPassword = ref('')
const loading = ref(false)
const error = ref(null)
// checking | ready | invalid | done
const state = ref('checking')
const tokenHash = ref(null)

const EXPIRED = 'This reset link has expired or has already been used. Request a new one below; it works from any device.'

const invalid = (message) => {
  error.value = message
  state.value = 'invalid'
}

// Keep the one-time token out of the address bar and browser history
const clearUrl = () => window.history.replaceState(null, '', window.location.pathname)

onMounted(async () => {
  const query = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.substring(1))

  // Supabase sends people back with an error when the link is expired or reused
  const errorCode = query.get('error_code') || hash.get('error_code')
  const errorDescription = query.get('error_description') || hash.get('error_description')
  if (errorCode || errorDescription) {
    clearUrl()
    return invalid(errorCode === 'otp_expired' || !errorDescription ? EXPIRED : `${errorDescription}. Request a new reset link below.`)
  }

  if (query.get('token_hash')) {
    if (query.get('type') !== 'recovery') return invalid('This isn\'t a password reset link. Request a new one below.')
    tokenHash.value = query.get('token_hash')
    clearUrl()
    state.value = 'ready'
    return
  }

  if (hash.get('access_token') && hash.get('refresh_token')) {
    const { error: sessionError } = await client.auth.setSession({
      access_token: hash.get('access_token'),
      refresh_token: hash.get('refresh_token')
    })
    clearUrl()
    if (sessionError) return invalid(EXPIRED)
  }

  // getSession waits for the client to finish handling a ?code= link
  const hadCode = query.has('code')
  const { data } = await client.auth.getSession()
  if (hadCode) clearUrl()
  if (!data.session) {
    return invalid(hadCode
      ? 'This reset link only works in the browser you requested it from, or it has expired. Request a new one below; new links work from any device.'
      : 'Open this page from the link in your password reset email, or request a new one below.')
  }
  state.value = 'ready'
})

const handleUpdatePassword = async () => {
  error.value = null

  if (password.value !== confirmPassword.value) {
    error.value = 'Passwords do not match'
    return
  }
  if (password.value.length < 6) {
    error.value = 'Password must be at least 6 characters'
    return
  }

  loading.value = true
  try {
    if (tokenHash.value) {
      const { error: verifyError } = await client.auth.verifyOtp({ token_hash: tokenHash.value, type: 'recovery' })
      if (verifyError) return invalid(EXPIRED)
      tokenHash.value = null // used now; a retry below reuses the session
    }

    const { error: updateError } = await client.auth.updateUser({ password: password.value })
    if (updateError) {
      if (updateError.name === 'AuthSessionMissingError') return invalid(EXPIRED)
      error.value = updateError.code === 'same_password'
        ? 'Your new password must be different from your old one.'
        : updateError.message
      return
    }

    state.value = 'done'
    setTimeout(() => navigateTo('/'), 2000)
  } finally {
    loading.value = false
  }
}
</script>
