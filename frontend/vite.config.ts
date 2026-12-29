import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // lets you open the dev app from your phone on the same Wi-Fi
    proxy: { '/api': 'http://localhost:5080' },
  },
  build: {
    outDir: '../backend/wwwroot', // .NET serves the built app: one free host for both
    emptyOutDir: true,
  },
})
