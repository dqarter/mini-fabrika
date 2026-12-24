import { defineConfig } from 'vite';

// İki sayfa: ikiz (index.html) ve durum sayfası (durum.html)
export default defineConfig({
  build: {
    rollupOptions: {
      input: ['index.html', 'durum.html'],
    },
  },
});
