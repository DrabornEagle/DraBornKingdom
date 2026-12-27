import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  optimizeDeps: { include: ['three', 'three/addons/utils/BufferGeometryUtils.js'] },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/three/')) return 'three'
        }
      }
    }
  }
})
