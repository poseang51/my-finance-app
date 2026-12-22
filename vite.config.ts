import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Content Security Policy: the browser refuses any script, connection or frame that is not
// listed here. So even if bad text got into your data, it could not load code from elsewhere
// or send your records to a stranger's server. Added to the built app only (the dev server
// needs inline scripts for hot reload).
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  // GitHub (sync), Google Drive (backup), Google sign-in
  "connect-src 'self' data: blob: https://api.github.com https://gist.githubusercontent.com https://www.googleapis.com https://accounts.google.com/gsi/",
  'frame-src https://accounts.google.com/gsi/',
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

const securityPolicy: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml(html) {
    return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`)
  },
}

// https://vite.dev/config/
export default defineConfig({
  // Relative paths, so the same build works at any address,
  // e.g. https://poseang51.github.io/my-finance-app/ on GitHub Pages.
  base: './',
  build: {
    rolldownOptions: {
      output: {
        // Put big libraries in their own files. They change rarely,
        // so after an app update the browser can keep using them.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/ },
            { name: 'dexie', test: /node_modules[\\/](dexie|dexie-react-hooks)[\\/]/ },
            { name: 'charts', test: /node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor|es-toolkit|immer|redux|@reduxjs|reselect|use-sync-external-store)[\\/]/ },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    securityPolicy,
    // PWA: makes the app installable and lets it open without internet.
    // A "service worker" saves the app files (HTML, JS, CSS, fonts, icons) on the device.
    // Your financial data is NOT in these files: it stays in IndexedDB and is never uploaded.
    VitePWA({
      registerType: 'prompt', // ask before switching to a new version
      manifest: {
        name: 'MY FINANCE APP',
        short_name: 'My Finance',
        description: 'Personal finance manager (USD + KHR). Works offline. Your data stays on this device.',
        lang: 'km',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#0f172a',
        theme_color: '#0f172a',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Save every built file, including the Khmer and Latin fonts.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // The charts make the main file bigger than the 2 MB default limit allows for safety.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
})
