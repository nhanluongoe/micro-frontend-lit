import {
  parseMicroAppManifest,
  SHELL_CONTRACT_NAME,
  SHELL_CONTRACT_VERSION,
  type MicroAppManifestV1,
} from '@micro-frontend-lit/micro-app-contract';
import type { Plugin } from 'vite';

const MANIFEST_FILE = 'micro-app-manifest.json';
const SOURCE_ENTRY = 'src/main.ts';
const BUILT_ENTRY = 'main.js';
const SHELL_ORIGINS = ['http://127.0.0.1:5174', 'http://localhost:5174'];

/** What a micro-app says about itself. The plugin works out the rest. */
export interface MicroAppOptions
  extends Pick<
    MicroAppManifestV1,
    'id' | 'version' | 'builtWith' | 'capabilities'
  > {}

/**
 * Makes a Vite project a micro-app: publishes its manifest, and builds it as
 * one JavaScript module that the shell can import from another origin.
 */
export function microAppPlugin(options: MicroAppOptions): Plugin {
  const createManifest = (entry: string): string => {
    // Validate here, so that a mistake stops the dev server or the build.
    const manifest = parseMicroAppManifest({
      ...options,
      manifestVersion: 1,
      element: options.id,
      shellContract: {
        name: SHELL_CONTRACT_NAME,
        version: SHELL_CONTRACT_VERSION,
      },
      entry: `./${entry}`,
    });
    return `${JSON.stringify(manifest, null, 2)}\n`;
  };
  const sourceManifest = createManifest(SOURCE_ENTRY);
  const builtManifest = createManifest(BUILT_ENTRY);

  return {
    name: 'micro-app',

    config: (_config, { command }) => ({
      server: {
        host: '127.0.0.1',
        strictPort: true,
        cors: { origin: SHELL_ORIGINS },
      },
      build: {
        lib: {
          entry: SOURCE_ENTRY,
          formats: ['es'],
          fileName: () => BUILT_ENTRY,
        },
      },
      // Vite leaves this in library builds, but browsers have no "process".
      define:
        command === 'build'
          ? { 'process.env.NODE_ENV': JSON.stringify('production') }
          : {},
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
