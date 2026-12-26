import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: 'dev.html'
    }
  },
  server: {
    host: '127.0.0.1',
    port: 5173
  }
});
