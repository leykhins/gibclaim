<template>
  <div class="flex flex-col items-center justify-center min-h-screen p-4">
    <Card v-if="!user" class="w-full max-w-md">
      <CardHeader>
        <img src="/gibraltar_construction_logo.svg" alt="Gibraltar Construction Logo" width="60%" height="auto" class="mx-auto mb-3" />
        <CardTitle class="text-center">Login</CardTitle>
        <CardDescription class="text-center">
          Enter your credentials to access your account
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form @submit.prevent="handleLogin" class="space-y-4">
          <div class="space-y-2">
            <Label for="email">Email</Label>
            <Input 
              id="email" 
              v-model="email" 
              type="email" 
              placeholder="your@email.com"
              required
            />
          </div>
          
          <div class="space-y-2">
            <Label for="password">Password</Label>
            <Input 
              id="password" 
              v-model="password" 
              type="password" 
              placeholder="••••••••"
              required
            />
          </div>
          
          <Button 
            type="submit" 
            class="w-full"
            :disabled="loading"
          >
            <Loader2 v-if="loading" class="mr-2 h-4 w-4 animate-spin" />
            Login
          </Button>
        </form>
        
        <Alert v-if="error" variant="destructive" class="mt-4">
          <AlertCircle class="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{{ error }}</AlertDescription>
        </Alert>

        <Alert v-if="successMessage" variant="default" class="mt-4">
          <CheckCircle class="h-4 w-4" />
          <AlertTitle>Success</AlertTitle>
          <AlertDescription>{{ successMessage }}</AlertDescription>
        </Alert>
      </CardContent>
      <CardFooter>
        <div class="flex flex-col text-center w-full text-sm">
          <p class="text-muted-foreground">
            Need an account? Ask an admin to invite you.
          </p>
          <NuxtLink to="/request_password_reset" >
            <Button variant="link" class="p-0 ml-1">
              Forgot Password?
            </Button>
          </NuxtLink>
        </div>
      </CardFooter>
    </Card>
    
    <!-- Simple dashboard when logged in -->
    <Card v-else class="w-full max-w-md">
      <CardHeader>
        <CardTitle>Dashboard</CardTitle>
        <CardDescription>Welcome to your account</CardDescription>
      </CardHeader>
      <CardContent>
        <p>You are logged in as: {{ user.email }}</p>
      </CardContent>
      <CardFooter>
        <Button @click="handleLogout" variant="outline">Logout</Button>
      </CardFooter>
    </Card>
  </div>
</template>

<script setup>
import { Loader2, AlertCircle, CheckCircle } from 'lucide-vue-next'

definePageMeta({
  title: 'Login'
})

const client = useSupabaseClient()
const user = useSupabaseUser()
const router = useRouter()

const email = ref('')
const password = ref('')
const loading = ref(false)
const error = ref(null)
const successMessage = ref(null)

// Redirect if already logged in
onMounted(() => {
  if (user.value) {
    navigateTo('/e/')
  }
})

// Watch for user changes
watch(user, (newUser) => {
  if (newUser) {
    navigateTo('/e/')
  }
})

const handleLogin = async () => {
  error.value = null
  successMessage.value = null
  loading.value = true
  
  try {
    const { error: loginError } = await client.auth.signInWithPassword({
      email: email.value,
      password: password.value
    })
    
    if (loginError) throw loginError
    // Redirect will happen via the user watcher
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

const handleLogout = async () => {
  await client.auth.signOut()
}

</script>


