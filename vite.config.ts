import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// En desarrollo, /api se reenvía a `npm run dev:api` (wrangler dev en el puerto 8790).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5175,
    // Permite probar la cámara desde el celular con un túnel HTTPS (cloudflared)
    allowedHosts: ['.trycloudflare.com'],
    proxy: { '/api': 'http://127.0.0.1:8790' },
  },
  build: { chunkSizeWarningLimit: 4000 },
})
