import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  root: 'client',
  plugins: [react()],
  server: { port: 5300, strictPort: true, proxy: { '/api': 'http://localhost:3300' } },
  build: { outDir: 'dist',
    // The first ones with light-dark(), which both themes are written in.
    cssTarget: ['chrome123', 'safari17.5', 'firefox120'],
    // The security policy refuses fonts written into the stylesheet as data.
    assetsInlineLimit: 0, emptyOutDir: true },
})
