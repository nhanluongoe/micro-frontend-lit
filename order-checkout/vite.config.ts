import angular from '@analogjs/vite-plugin-angular';
import { microAppPlugin } from '@micro-frontend-lit/vite-plugin-micro-app-manifest';
import { defineConfig } from 'vite';

import manifest from './manifest.json' with { type: 'json' };

export default defineConfig({
  plugins: [
    microAppPlugin(manifest),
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
