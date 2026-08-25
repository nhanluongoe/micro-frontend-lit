import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import type { MicroAppManifestV1 } from '@micro-frontend-lit/micro-app-contract';

import packageJson from './package.json' with { type: 'json' };
import {
  createMicroAppManifest,
  MICRO_APP_ASSETS,
  MICRO_APP_DEVELOPMENT_ASSETS,
} from './src/micro-app-manifest.ts';

function serializeManifest(manifest: MicroAppManifestV1) {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

function microAppManifestPlugin(
  productionManifest: MicroAppManifestV1,
  developmentManifest: MicroAppManifestV1,
): Plugin {
  const productionSource = serializeManifest(productionManifest);
  const developmentSource = serializeManifest(developmentManifest);

  return {
    name: 'micro-app-manifest',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const pathname = request.url?.split('?', 1)[0];

        if (pathname !== '/micro-app-manifest.json') {
          next();
          return;
        }

        response.statusCode = 200;
        response.setHeader('Content-Type', 'application/json; charset=utf-8');
        response.setHeader('Cache-Control', 'no-store');
        response.end(developmentSource);
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'micro-app-manifest.json',
        source: productionSource,
      });
    },
  };
}

const productionManifest = createMicroAppManifest(packageJson.version);
const developmentManifest = createMicroAppManifest(
  packageJson.version,
  MICRO_APP_DEVELOPMENT_ASSETS,
);
const cssFileName = MICRO_APP_ASSETS.styles[0].replace(/\.css$/u, '');

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    microAppManifestPlugin(productionManifest, developmentManifest),
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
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
