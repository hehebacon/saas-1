import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig({
  root: 'apps/program',
  plugins: [react()],
  build: { outDir: '../../dist-program', emptyOutDir: true, rollupOptions: { input: resolve(process.cwd(), 'apps/program/index.html') } },
})
