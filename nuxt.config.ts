// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['nuxt-auth-utils', '@nuxt/eslint'],
  devtools: { enabled: false },
  app: {
    head: {
      htmlAttrs: { lang: 'id' },
      title: 'Silsilahku',
      link: [{ rel: 'icon', type: 'image/png', href: '/silsilahku.png' }],
      meta: [
        { name: 'application-name', content: 'Silsilahku' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'description', content: 'Jelajahi pohon keluarga, cari kerabat, dan kenali hubungan antargenerasi di Silsilahku.' },
        { name: 'theme-color', content: '#244c40' },
      ],
    },
  },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    // Set NUXT_DATABASE_URL in the environment. Never commit the value.
    databaseUrl: '',
    // Directory for uploaded photos. Set NUXT_UPLOAD_DIR in production.
    uploadDir: './.data/uploads',
    session: {
      maxAge: 60 * 60 * 24 * 14,
      // Secure (HTTPS-only) in production builds; plain http on localhost in dev.
      cookie: { secure: process.env.NODE_ENV === 'production', sameSite: 'lax' },
    },
    public: {
      // Default: ask search engines not to index family data.
      allowIndexing: false,
    },
  },
  routeRules: {
    '/**': {
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
        // Production only: the dev server needs eval and a websocket for HMR.
        // 'unsafe-inline' for scripts is needed for Nuxt's inline config script; external scripts stay blocked.
        ...(process.env.NODE_ENV === 'production'
          ? {
              'Content-Security-Policy': [
                `default-src 'self'`,
                `script-src 'self' 'unsafe-inline'`,
                `style-src 'self' 'unsafe-inline'`,
                `img-src 'self' data: blob:`,
                `connect-src 'self'`,
                `font-src 'self'`,
                `object-src 'none'`,
                `base-uri 'self'`,
                `form-action 'self'`,
                `frame-ancestors 'none'`,
              ].join('; '),
            }
          : {}),
      },
    },
  },
  compatibilityDate: '2026-11-01',
  typescript: { strict: true },
  eslint: { config: { stylistic: true } },
})
