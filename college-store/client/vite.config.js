import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, /api, /uploads and /socket.io are proxied to the Express server so cookies stay same-origin.
const target = process.env.VITE_DEV_API || 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target, changeOrigin: true },
      '/uploads': { target, changeOrigin: true },
      '/socket.io': { target, ws: true, changeOrigin: true }
    }
  },
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three', '@react-three/fiber'],
          motion: ['framer-motion', 'gsap']
        }
      }
    }
  }
});
