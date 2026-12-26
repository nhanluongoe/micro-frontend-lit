import angular from '@analogjs/vite-plugin-angular';
import { MICRO_APP_NAVIGATION_REQUESTED } from '@micro-frontend-lit/micro-app-contract';
import { CART_CLEAR_REQUESTED } from '@micro-frontend-lit/micro-app-contract/commerce';
import { microAppPlugin } from '@micro-frontend-lit/vite-plugin-micro-app-manifest';
import { defineConfig } from 'vite';

import packageJson from './package.json' with { type: 'json' };

export default defineConfig({
  plugins: [
    microAppPlugin({
      id: 'order-checkout',
      version: packageJson.version,
      builtWith: ['Lit', 'Angular'],
      requests: [MICRO_APP_NAVIGATION_REQUESTED, CART_CLEAR_REQUESTED],
    }),
    angular({
      // Leave "noEmit" out of this file: Angular obeys it and the bundle comes out empty.
      tsconfig: 'tsconfig.json',
      // Keep styles in the JavaScript. Separate files would be requested from the shell's server.
      externalizeStyles: false,
    }),
  ],
  resolve: { mainFields: ['module'] },
  server: { port: 5178 },
});
