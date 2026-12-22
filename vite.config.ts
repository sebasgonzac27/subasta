import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Fixed ports: saved data belongs to the origin, so the port must never drift.
export default defineConfig({
  base: './', // relative paths: GitHub Pages serves from /<repo>/
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
})
