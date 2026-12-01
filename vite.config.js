import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const API_TARGET = 'http://localhost:4000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [ react() ],
  server: {
    port: 3000,
    open: true,
    // /api, /uploads 요청은 Express 서버(server/)로 전달합니다.
    proxy: {
      '/api': { target: API_TARGET, changeOrigin: true },
      '/uploads': { target: API_TARGET, changeOrigin: true },
    },
  },
  build: { outDir: 'dist' },
})
