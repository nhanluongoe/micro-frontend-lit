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
      capabilities: {
        consumes: ['appData', 'auth'],
        requests: ['navigation', 'cartItemAdd'],
      },
    }),
    react(),
  ],
  server: { port: 5176 },
});
