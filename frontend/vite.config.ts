import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  // URL pública do site pro Open Graph virar absoluta em produção.
  // Sem VITE_SITE_URL, cai pro caminho relativo /og-devmode.jpg.
  const siteUrl = (env.VITE_SITE_URL ?? '').replace(/\/$/, '')
  return {
    plugins: [
      react(),
      {
        name: 'devmode-og-site-url',
        transformIndexHtml: (html: string) => html.replace(/%VITE_SITE_URL%/g, siteUrl),
      },
    ],
    server: { port: 5173 },
  }
})
