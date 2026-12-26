import { parseMicroAppManifest } from '@micro-frontend-lit/micro-app-contract';
import type { Plugin } from 'vite';

const MANIFEST_FILE = 'micro-app-manifest.json';
const SOURCE_ENTRY = 'src/main.ts';
const SHELL_ORIGINS = ['http://127.0.0.1:5174', 'http://localhost:5174'];

/**
 * Makes a Vite project a micro-app: publishes its manifest, and builds it as
 * one JavaScript module that the shell can import from another origin.
 *
 * Pass it the contents of the project's manifest.json.
 */
export function microAppPlugin(manifestJson: unknown): Plugin {
  // Check here, so that a mistake stops the dev server or the build.
  const manifest = parseMicroAppManifest(manifestJson);

  return {
    name: 'micro-app',

    config: () => ({
      // Built files find each other by their own address, not the shell's.
      base: './',
      server: {
        host: '127.0.0.1',
        strictPort: true,
        cors: { origin: SHELL_ORIGINS },
      },
      build: {
        // Build the module that the manifest names. Without this, Vite would
        // build index.html, which is only for running an app alone.
        rolldownOptions: {
          input: SOURCE_ENTRY,
          output: { entryFileNames: manifest.entry.replace('./', '') },
        },
      },
    }),

    // In development, there is no build yet, so point at the source instead.
    configureServer(server) {
      server.middlewares.use(`/${MANIFEST_FILE}`, (_request, response) => {
        response.setHeader('Content-Type', 'application/json; charset=utf-8');
        response.end(toJson({ ...manifest, entry: `./${SOURCE_ENTRY}` }));
      });
    },

    // In a build, the manifest is written beside the module as it is.
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: MANIFEST_FILE,
        source: toJson(manifest),
      });
    },
  };
}

function toJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}
