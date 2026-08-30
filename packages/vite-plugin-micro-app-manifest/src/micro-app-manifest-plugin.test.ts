import {
  SHELL_CONTRACT_NAME,
  SHELL_CONTRACT_VERSION,
  type MicroAppManifestV1,
} from '@micro-frontend-lit/micro-app-contract';
import { describe, expect, it, vi } from 'vitest';
import type { Plugin } from 'vite';

import { microAppManifestPlugin } from './micro-app-manifest-plugin';

type HookHandler = (...args: unknown[]) => unknown;

interface TestResponse {
  statusCode: number;
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
}

type TestMiddleware = (
  request: { url?: string },
  response: TestResponse,
  next: () => void,
) => void;

const productionManifest: MicroAppManifestV1 = {
  manifestVersion: 1,
  id: 'example-app',
  version: '1.2.3',
  element: 'example-app',
  shellContract: {
    name: SHELL_CONTRACT_NAME,
    version: SHELL_CONTRACT_VERSION,
  },
  assets: {
    javascript: './main.js',
    styles: ['./main.css'],
  },
  capabilities: {
    consumes: ['identity'],
    requests: [],
  },
};

const developmentManifest: MicroAppManifestV1 = {
  ...productionManifest,
  assets: {
    javascript: './src/development.ts',
    styles: ['./src/main.css'],
  },
};

function getHookHandler(hook: unknown): HookHandler {
  if (typeof hook === 'function') {
    return hook as HookHandler;
  }

  if (hook && typeof hook === 'object') {
    const handler = (hook as { handler?: unknown }).handler;

    if (typeof handler === 'function') {
      return handler as HookHandler;
    }
  }

  throw new Error('Expected the Vite plugin hook to be defined.');
}

function registerMiddleware(plugin: Plugin): TestMiddleware {
  let middleware: TestMiddleware | undefined;
  const server = {
    middlewares: {
      use(candidate: TestMiddleware) {
        middleware = candidate;
      },
    },
  };

  Reflect.apply(getHookHandler(plugin.configureServer), undefined, [server]);

  if (!middleware) {
    throw new Error('Expected the plugin to register development middleware.');
  }

  return middleware;
}

function createResponse(): TestResponse {
  return {
    statusCode: 0,
    setHeader: vi.fn(),
    end: vi.fn(),
  };
}

describe('microAppManifestPlugin', () => {
  it('serves the development manifest and ignores unrelated requests', () => {
    const plugin = microAppManifestPlugin({
      manifest: productionManifest,
      developmentManifest,
    });
    const middleware = registerMiddleware(plugin);
    const response = createResponse();
    const next = vi.fn();

    middleware(
      { url: '/micro-app-manifest.json?cache-bust=1' },
      response,
      next,
    );

    expect(response.statusCode).toBe(200);
    expect(response.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'application/json; charset=utf-8',
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'no-store',
    );
    expect(response.end).toHaveBeenCalledWith(
      `${JSON.stringify(developmentManifest, null, 2)}\n`,
    );
    expect(next).not.toHaveBeenCalled();

    middleware({ url: '/another-resource' }, createResponse(), next);
    expect(next).toHaveBeenCalledOnce();
  });

  it('emits the production manifest using a configurable file name', () => {
    const plugin = microAppManifestPlugin({
      manifest: productionManifest,
      developmentManifest,
      fileName: 'manifests/example-app.json',
    });
    const emitFile = vi.fn();

    Reflect.apply(getHookHandler(plugin.generateBundle), { emitFile }, [
      {},
      {},
      false,
    ]);

    expect(emitFile).toHaveBeenCalledWith({
      type: 'asset',
      fileName: 'manifests/example-app.json',
      source: `${JSON.stringify(productionManifest, null, 2)}\n`,
    });
  });

  it('rejects invalid manifests and unsafe file names immediately', () => {
    expect(() =>
      microAppManifestPlugin({
        manifest: {
          ...productionManifest,
          manifestVersion: 2,
        } as unknown as MicroAppManifestV1,
      }),
    ).toThrow('manifestVersion must be 1');

    expect(() =>
      microAppManifestPlugin({
        manifest: productionManifest,
        fileName: '../micro-app-manifest.json',
      }),
    ).toThrow('Invalid micro-app manifest fileName');
  });
});
