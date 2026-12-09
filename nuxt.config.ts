import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: true },
  modules: [
    'shadcn-nuxt',
    '@nuxtjs/supabase'
  ],
  css: ['~/assets/css/tailwind.css'],
  shadcn: {
    /**
     * Prefix for all the imported component
     */
    prefix: '',
    /**
     * Directory that the component lives in.
     */
    componentDir: '@/components/ui'
  },
  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: ['cookie'],
      exclude: ['heic-to']
    },
    define: {
      global: 'globalThis'
    }
  },
  runtimeConfig: {
    resendApiKey: process.env.RESEND_API_KEY,
    emailFrom: process.env.FROM_EMAIL,
    supabaseServiceKey: process.env.SUPABASE_SERVICE_KEY,

    // Public (available on client)
    public: {
      supabaseUrl: process.env.SUPABASE_URL,
      supabaseKey: process.env.SUPABASE_KEY,
      googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY,
      siteUrl: process.env.SITE_URL
    }
  },
  supabase: {
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_KEY,
    redirectOptions: {
      login: '/',
      callback: '/confirm',
      exclude: ['/public/*', '/reset_password', '/request_password_reset', '/signup'],
    },
    clientOptions: {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true
      }
    }
  },
  nitro: {
    esbuild: {
      options: {
        logLevel: 'warning'
      }
    }
  }
})
