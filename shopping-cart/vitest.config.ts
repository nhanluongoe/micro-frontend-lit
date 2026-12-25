import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [vue({ features: { customElement: true } })],
  test: {
    environment: 'jsdom',
    // Vitest empties CSS by default, and these styles are part of the component.
    css: true,
  },
});
