import { MICRO_APP_NAVIGATION_REQUESTED } from '@micro-frontend-lit/micro-app-contract';
import { CART_ITEM_UPDATE_REQUESTED } from '@micro-frontend-lit/micro-app-contract/commerce';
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
      requests: [MICRO_APP_NAVIGATION_REQUESTED, CART_ITEM_UPDATE_REQUESTED],
    }),
    // Compile <style> blocks to strings, which Vue adds to the element's shadow root.
    vue({ features: { customElement: true } }),
  ],
  server: { port: 5177 },
});
