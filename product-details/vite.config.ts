import { microAppPlugin } from '@micro-frontend-lit/vite-plugin-micro-app-manifest';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import manifest from './manifest.json' with { type: 'json' };

export default defineConfig({
  plugins: [microAppPlugin(manifest), react()],
  server: { port: 5176 },
});
