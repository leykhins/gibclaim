import { toast } from 'vue-sonner'

export default defineNuxtRouteMiddleware(async (to) => {
  const client = useSupabaseClient()
  const user = useSupabaseUser()

  if (!user.value) {
    toast.error('Authentication Required', { description: 'Please log in to access this page' })
    return navigateTo('/')
  }

  try {
    const { data, error } = await client
      .from('users')
      .select('role')
      .eq('id', user.value.id)
      .single()

    if (error) throw error

    if (data.role === 'admin' || data.role === 'reviewer') {
      return
    }

    toast.error('Access Denied', { description: 'You do not have reviewer privileges to access this page' })

    switch (data.role) {
      case 'manager':
        return navigateTo('/m/')
      case 'accounting':
        return navigateTo('/f/')
      default:
        return navigateTo('/e/')
    }
  } catch (error) {
    console.error('Error checking reviewer status:', error)
    toast.error('Authentication Error', { description: 'There was a problem verifying your access rights' })
    return navigateTo('/e/')
  }
})
