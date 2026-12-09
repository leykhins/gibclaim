import { toast } from 'vue-sonner'

export default defineNuxtRouteMiddleware(async (to) => {
  const client = useSupabaseClient()
  const user = useSupabaseUser()
  
  // If no user, redirect to login
  if (!user.value) {
    toast.error('Authentication Required', { description: 'Please log in to access this page' })
    return navigateTo('/')
  }
  
  try {
    // Check if user is manager or admin
    const { data, error } = await client
      .from('users')
      .select('role')
      .eq('id', user.value.id)
      .single()
    
    if (error) throw error
    
    // If admin, always allow access without redirection
    if (data.role === 'admin') {
      return
    }
    
    // If manager, allow access
    if (data.role === 'manager') {
      return
    }
    
    // If not manager or admin, redirect to appropriate dashboard based on role
    toast.error('Access Denied', { description: 'You do not have manager privileges to access this page' })
    
    switch (data.role) {
      case 'accountant':
      case 'accounting':
        return navigateTo('/f/')
      case 'reviewer':
        return navigateTo('/r/')
      default:
        return navigateTo('/e/')
    }
  } catch (error) {
    console.error('Error checking manager status:', error)
    toast.error('Authentication Error', { description: 'There was a problem verifying your access rights' })
    return navigateTo('/e/')
  }
}) 