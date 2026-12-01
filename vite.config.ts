import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' → rutas relativas: funciona en GitHub Pages bajo cualquier nombre de repositorio
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 6000, sourcemap: false },
})
