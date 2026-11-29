import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // Ensures assets resolve properly on GitHub Pages
  build: {
    rollupOptions: {
      input: { main: 'index.html', moneyPrototype: 'art_src/money/prototype/index.html' },
    },
  },
});
