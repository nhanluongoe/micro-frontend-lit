import { MICRO_APP_NAVIGATION_REQUESTED } from '@micro-frontend-lit/micro-app-contract';
import { CART_ITEM_ADD_REQUESTED } from '@micro-frontend-lit/micro-app-contract/commerce';
import { microAppPlugin } from '@micro-frontend-lit/vite-plugin-micro-app-manifest';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import packageJson from './package.json' with { type: 'json' };

export default defineConfig({
  plugins: [
    microAppPlugin({
      id: 'product-details',
      version: packageJson.version,
      builtWith: ['Lit', 'React'],
      requests: [MICRO_APP_NAVIGATION_REQUESTED, CART_ITEM_ADD_REQUESTED],
    }),
    react(),
  ],
  server: { port: 5176 },
});
