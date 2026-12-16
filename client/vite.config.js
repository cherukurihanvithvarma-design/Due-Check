import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true, // the API only allows this origin
    proxy: { '/api': 'http://127.0.0.1:4000' },
  },
});
