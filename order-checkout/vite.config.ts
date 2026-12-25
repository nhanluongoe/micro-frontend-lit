import angular from '@analogjs/vite-plugin-angular';
import { microAppManifestPlugin } from '@micro-frontend-lit/vite-plugin-micro-app-manifest';
import { defineConfig } from 'vite';

import packageJson from './package.json' with { type: 'json' };
import {
  createMicroAppManifest,
  MICRO_APP_DEVELOPMENT_JAVASCRIPT,
  MICRO_APP_JAVASCRIPT,
} from './src/micro-app-manifest.ts';

export default defineConfig({
  resolve: {
    mainFields: ['module'],
  },
  plugins: [
    angular({
      // Leave "noEmit" out of this file: Angular obeys it and the bundle comes out empty.
      tsconfig: 'tsconfig.json',
      // Keep styles in the JavaScript. Separate files would be requested from the shell's server.
      externalizeStyles: false,
    }),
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
    port: 5178,
    strictPort: true,
    cors: {
      origin: [
        'http://127.0.0.1:5174',
        'http://localhost:5174',
      ],
    },
  },
  build: {
    lib: {
      entry: 'src/main.ts',
      formats: ['es'],
      fileName: () => MICRO_APP_JAVASCRIPT,
    },
  },
});
