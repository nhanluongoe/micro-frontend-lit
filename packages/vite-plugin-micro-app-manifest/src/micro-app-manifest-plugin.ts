import {
  parseMicroAppManifest,
  SHELL_CONTRACT_VERSION,
  type MicroAppManifestV1,
} from '@micro-frontend-lit/micro-app-contract';
import type { Plugin } from 'vite';

const MANIFEST_FILE = 'micro-app-manifest.json';
const SOURCE_ENTRY = 'src/main.ts';
const BUILT_ENTRY = 'main.js';
const SHELL_ORIGINS = ['http://127.0.0.1:5174', 'http://localhost:5174'];

/** What a micro-app says about itself. The plugin works out the rest. */
export type MicroAppOptions = Pick<
  MicroAppManifestV1,
  'id' | 'version' | 'builtWith' | 'requests'
>;

/**
 * Makes a Vite project a micro-app: publishes its manifest, and builds it as
 * one JavaScript module that the shell can import from another origin.
 */
export function microAppPlugin(options: MicroAppOptions): Plugin {
  const createManifest = (entry: string): string => {
    // Validate here, so that a mistake stops the dev server or the build.
    const manifest = parseMicroAppManifest({
      ...options,
      contractVersion: SHELL_CONTRACT_VERSION,
      element: options.id,
      entry: `./${entry}`,
    });
    return `${JSON.stringify(manifest, null, 2)}\n`;
  };
  const sourceManifest = createManifest(SOURCE_ENTRY);
  const builtManifest = createManifest(BUILT_ENTRY);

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
        // The shell imports this file, so it needs a fixed name. Without this,
        // Vite would build index.html, which is only for running an app alone.
        rolldownOptions: {
          input: SOURCE_ENTRY,
          output: { entryFileNames: BUILT_ENTRY },
        },
      },
    }),

    // In development, the manifest points at the source.
    configureServer(server) {
      server.middlewares.use(`/${MANIFEST_FILE}`, (_request, response) => {
        response.setHeader('Content-Type', 'application/json; charset=utf-8');
        response.end(sourceManifest);
      });
    },

    // In a build, it is written beside the bundle and points at that.
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: MANIFEST_FILE,
        source: builtManifest,
      });
    },
  };
}
