import { toast } from 'vue-sonner'

export default defineNuxtRouteMiddleware(async (to) => {
  const user = useSupabaseUser()
  
  // If no user, redirect to login
  if (!user.value) {
    toast.error('Authentication Required', { description: 'Please log in to access this page' })
    return navigateTo('/')
  }
  
  // All authenticated users can access employee routes
  return
}) 