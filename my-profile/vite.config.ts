import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

import packageJson from './package.json' with { type: 'json' };
import {
  createMicroAppManifest,
  MICRO_APP_ASSETS,
  type MicroAppManifest,
} from './src/micro-app-manifest.ts';

function microAppManifestPlugin(manifest: MicroAppManifest): Plugin {
  const source = `${JSON.stringify(manifest, null, 2)}\n`;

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
        response.end(source);
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'micro-app-manifest.json',
        source,
      });
    },
  };
}

const manifest = createMicroAppManifest(packageJson.version);
const cssFileName = MICRO_APP_ASSETS.styles[0].replace(/\.css$/u, '');

export default defineConfig(({ command }) => ({
  plugins: [react(), microAppManifestPlugin(manifest)],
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
