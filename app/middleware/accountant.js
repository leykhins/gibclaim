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
    // Check if user is accountant or admin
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
    
    // If accountant, allow access
    if (data.role === 'accounting') {
      return
    }
    
    // If not accountant or admin, redirect to appropriate dashboard based on role
    toast.error('Access Denied', { description: 'You do not have accounting privileges to access this page' })
    
    switch (data.role) {
      case 'manager':
        return navigateTo('/m/')
      case 'reviewer':
        return navigateTo('/r/')
      default:
        return navigateTo('/e/')
    }
  } catch (error) {
    console.error('Error checking accountant status:', error)
    toast.error('Authentication Error', { description: 'There was a problem verifying your access rights' })
    return navigateTo('/e/')
  }
}) 