import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Makes the app icons from public/icon.svg:
//   npx pwa-assets-generator
// Maskable (Android) and Apple icons get a full blue background, so no white corners show.
const blue = { background: '#2563eb', fit: 'contain' } as const

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: blue },
    apple: { ...minimal2023Preset.apple, resizeOptions: blue },
  },
  images: ['public/icon.svg'],
})
