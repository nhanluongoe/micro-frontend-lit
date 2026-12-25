import { microAppManifestPlugin } from '@micro-frontend-lit/vite-plugin-micro-app-manifest';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

import packageJson from './package.json' with { type: 'json' };
import {
  createMicroAppManifest,
  MICRO_APP_DEVELOPMENT_JAVASCRIPT,
  MICRO_APP_JAVASCRIPT,
} from './src/micro-app-manifest.ts';

export default defineConfig(({ command }) => ({
  plugins: [
    // Compile <style> blocks to strings, which Vue adds to the element's shadow root.
    vue({ features: { customElement: true } }),
    microAppManifestPlugin({
      manifest: createMicroAppManifest(packageJson.version),
      developmentManifest: createMicroAppManifest(
        packageJson.version,
        MICRO_APP_DEVELOPMENT_JAVASCRIPT,
      ),
    }),
  ],
  server: {
    host: '127.0.0.1',
    port: 5177,
    strictPort: true,
    cors: {
      origin: [
        'http://127.0.0.1:5174',
        'http://localhost:5174',
      ],
    },
  },
  define:
    command === 'build'
      ? { 'process.env.NODE_ENV': JSON.stringify('production') }
      : undefined,
  build: {
    lib: {
      entry: 'src/main.ts',
      formats: ['es'],
      fileName: () => MICRO_APP_JAVASCRIPT,
    },
  },
}));
