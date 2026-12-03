import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { offlineRelease } from './pwa-build/offlineRelease'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(), tailwindcss(), offlineRelease(),
    {
      name: 'social-preview-url',
      transformIndexHtml(html) {
        const site = process.env.URL
        if (!site) return html
        const image = new URL('/art/observatory-hero.webp', site)
        return html.replace('content="/art/observatory-hero.webp"', 'content="' + image.href + '"')
      },
    },
  ],
  define: {
    __BUILD_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev'),
  },
})
