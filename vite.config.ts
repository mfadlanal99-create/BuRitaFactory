import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/BuRitaFactory/' : '/',
  plugins: [react()],
  optimizeDeps: {
    include: ['react-is'],
  },
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          const normId = id.replace(/\\/g, '/')
          if (!normId.includes('/node_modules/')) return undefined
          if (normId.includes('/node_modules/three/')) return 'three-vendor'
          if (normId.includes('/node_modules/@react-three/')) return 'r3f-vendor'
          if (
            normId.includes('/node_modules/react/') ||
            normId.includes('/node_modules/react-dom/') ||
            normId.includes('/node_modules/scheduler/')
          ) {
            return 'react-vendor'
          }
          return undefined
        },
      },
    },
  },
}))
