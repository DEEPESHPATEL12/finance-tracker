import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'client',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true },
  // While developing, the page runs on Vite and API calls go on to Express.
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
});
