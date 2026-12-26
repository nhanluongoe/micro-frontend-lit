import { microAppPlugin } from '@micro-frontend-lit/vite-plugin-micro-app-manifest';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

import packageJson from './package.json' with { type: 'json' };

export default defineConfig({
  plugins: [
    microAppPlugin({
      id: 'shopping-cart',
      version: packageJson.version,
      builtWith: ['Vue'],
      capabilities: {
        consumes: ['appData'],
        requests: ['navigation', 'cartItemUpdate'],
      },
    }),
    // Compile <style> blocks to strings, which Vue adds to the element's shadow root.
    vue({ features: { customElement: true } }),
  ],
  server: { port: 5177 },
});
