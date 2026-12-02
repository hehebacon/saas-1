import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

export default defineConfig({
  root: 'apps/advanced',
  plugins: [react()],
  build: { outDir: '../../dist-advanced', emptyOutDir: true, rollupOptions: { input: resolve(process.cwd(), 'apps/advanced/index.html') } },
})
