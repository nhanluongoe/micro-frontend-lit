import { microAppPlugin } from '@micro-frontend-lit/vite-plugin-micro-app-manifest';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

import manifest from './manifest.json' with { type: 'json' };

export default defineConfig({
  plugins: [
    microAppPlugin(manifest),
    // Compile <style> blocks to strings, which Vue adds to the element's shadow root.
    vue({ features: { customElement: true } }),
  ],
  server: { port: 5177 },
});
