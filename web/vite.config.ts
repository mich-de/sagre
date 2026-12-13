import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// GitHub Pages serve il sito sotto /sagre/, Vercel alla radice.
// VITE_BASE permette di forzare la base in qualsiasi ambiente.
const base = process.env.VITE_BASE ?? (process.env.VERCEL ? '/' : '/sagre/')

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
})
