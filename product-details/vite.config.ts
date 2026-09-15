import { microAppManifestPlugin } from '@micro-frontend-lit/vite-plugin-micro-app-manifest';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import packageJson from './package.json' with { type: 'json' };
import {
  createMicroAppManifest,
  MICRO_APP_ASSETS,
  MICRO_APP_DEVELOPMENT_ASSETS,
} from './src/micro-app-manifest.ts';

const productionManifest = createMicroAppManifest(packageJson.version);
const developmentManifest = createMicroAppManifest(
  packageJson.version,
  MICRO_APP_DEVELOPMENT_ASSETS,
);
const cssFileName = MICRO_APP_ASSETS.styles[0].replace(/\.css$/u, '');

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    microAppManifestPlugin({
      manifest: productionManifest,
      developmentManifest,
    }),
  ],
  server: {
    host: '127.0.0.1',
    port: 5176,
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
      fileName: () => MICRO_APP_ASSETS.javascript,
      cssFileName,
    },
  },
}));
