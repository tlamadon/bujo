import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  server: {
    proxy: {
      '/couchdb': {
        target: 'http://localhost:5984',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/couchdb/, ''),
        auth: 'admin:changeme',
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      // A new version is fetched in the background and then waits: the app
      // says one is ready and switches when asked (src/appUpdate.ts), rather
      // than reloading under the user's hands.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'BuJo – Bullet Journal',
        short_name: 'BuJo',
        description: 'Local-first Bullet Journal PWA',
        theme_color: '#f8f7f2',
        background_color: '#f8f7f2',
        display: 'standalone',
        // The PNGs in public/ are favicon.svg rendered at size. The maskable
        // one (and apple-touch-icon.png) is the same mark on a full-bleed
        // background, smaller, so a launcher's mask cannot crop into it.
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Take charge of the page that installed the service worker, from
        // its first load. Otherwise that page is nobody's, and a new version
        // arriving while it is open would switch in unannounced.
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
      },
    }),
  ],
})
