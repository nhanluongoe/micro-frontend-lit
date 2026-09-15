import {
  parseMicroAppManifest,
  type MicroAppManifestV1,
} from '@micro-frontend-lit/micro-app-contract';
import type { Plugin } from 'vite';

const DEFAULT_MANIFEST_FILE_NAME = 'micro-app-manifest.json';

export interface MicroAppManifestPluginOptions {
  manifest: MicroAppManifestV1;
  developmentManifest?: MicroAppManifestV1;
  fileName?: string;
}

function validateFileName(fileName: string): string {
  // Reject traversal and absolute paths so the manifest stays in its output namespace.
  const segments = fileName.split('/');
  const hasInvalidSegment = segments.some(
    (segment) =>
      segment === '' ||
      segment === '.' ||
      segment === '..' ||
      !/^[.0-9A-Z_a-z-]+$/u.test(segment),
  );

  if (hasInvalidSegment) {
    throw new Error(
      'Invalid micro-app manifest fileName: use a relative path containing only letters, numbers, dots, underscores, hyphens, and forward slashes.',
    );
  }

  return fileName;
}

function serializeManifest(manifest: MicroAppManifestV1): string {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function microAppManifestPlugin(
  options: MicroAppManifestPluginOptions,
): Plugin {
  const fileName = validateFileName(
    options.fileName ?? DEFAULT_MANIFEST_FILE_NAME,
  );
  const productionManifest = parseMicroAppManifest(options.manifest);
  const developmentManifest = options.developmentManifest
    ? parseMicroAppManifest(options.developmentManifest)
    : productionManifest;
  const productionSource = serializeManifest(productionManifest);
  const developmentSource = serializeManifest(developmentManifest);
  const developmentPath = `/${fileName}`;

  return {
    name: 'micro-app-manifest',
    // Development serves a source-oriented manifest without emitting a build asset.
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const pathname = request.url?.split('?', 1)[0];

        if (pathname !== developmentPath) {
          next();
          return;
        }

        response.statusCode = 200;
        response.setHeader('Content-Type', 'application/json; charset=utf-8');
        response.setHeader('Cache-Control', 'no-store');
        response.end(developmentSource);
      });
    },
    // Production emits the bundle-oriented manifest beside the built assets.
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName,
        source: productionSource,
      });
    },
  };
}
