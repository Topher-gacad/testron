/**
 * Vite configuration for Testron client.
 * React plugin + Tailwind CSS v4 + proxy API calls to backend.
 */

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://localhost:3001',
        ws: true,
      },
      '/artifacts': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
