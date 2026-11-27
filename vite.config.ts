import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  // node_modules.broken is not named node_modules, so Vite crawls its HTML
  // fixtures (tesseract, rollup tests) and the dev server never responds.
  optimizeDeps: {
    entries: ['index.html'],
  },
  server: {
    host: '::',
    port: 5173,
    strictPort: true,
    watch: {
      ignored: ['**/node_modules.broken/**'],
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: {
        enabled: true
      },
      manifest: {
        name: 'Etsabeeh - Smart Tasbeeh',
        short_name: 'Etsabeeh',
        description: 'Modern, premium digital Tasbeeh and Dhikr tracker.',
        theme_color: '#047857',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        orientation: 'portrait',
        icons: [
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml'
          },
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'maskable'
          }
        ]
      }
    })
  ],
});
