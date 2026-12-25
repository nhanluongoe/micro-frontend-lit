import { describe, expect, it, vi } from 'vitest';

import { loadMicroApp } from './micro-app-loader';

const manifest = {
  manifestVersion: 1,
  id: 'test-app',
  version: '0.1.0',
  element: 'test-micro-app',
  shellContract: {
    name: 'commerce-shell',
    version: 1,
  },
  assets: {
    javascript: './src/main.ts',
    styles: ['./src/main.css'],
  },
  capabilities: {
    consumes: ['identity', 'auth'],
    requests: [],
  },
};

function createManifestResponse() {
  return {
    ok: true,
    status: 200,
    statusText: 'OK',
    url: 'https://cdn.example.com/test-app/micro-app-manifest.json',
    json: async () => manifest,
  } as Response;
}

describe('loadMicroApp', () => {
  it('validates before import, resolves assets, and creates the declared element', async () => {
    const fetcher = vi.fn(async () => createManifestResponse());
    const validateManifest = vi.fn();
    const onStage = vi.fn();
    const importModule = vi.fn(async () => {
      if (!customElements.get(manifest.element)) {
        customElements.define(manifest.element, class extends HTMLElement {});
      }
    });

    const loaded = await loadMicroApp(
      'https://registry.example.com/test-app.json',
      {
        fetcher,
        importModule,
        onStage,
        validateManifest,
      },
    );

    expect(fetcher).toHaveBeenCalledWith(
      'https://registry.example.com/test-app.json',
      {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      },
    );
    expect(validateManifest).toHaveBeenCalledOnce();
    expect(onStage.mock.calls.flat()).toEqual([
      'fetch-manifest',
      'check-manifest',
      'import-module',
    ]);
    expect(importModule).toHaveBeenCalledWith(
      'https://cdn.example.com/test-app/src/main.ts',
    );
    expect(loaded.assets.styles).toEqual([
      'https://cdn.example.com/test-app/src/main.css',
    ]);
    expect(loaded.element.localName).toBe('test-micro-app');
  });

  it('does not execute the module when optional shell policy validation fails', async () => {
    const importModule = vi.fn(async () => undefined);
    const onStage = vi.fn();

    await expect(
      loadMicroApp('https://example.com/manifest.json', {
        fetcher: async () => createManifestResponse(),
        importModule,
        onStage,
        validateManifest: () => {
          throw new Error('Incompatible app contract.');
        },
      }),
    ).rejects.toThrow('Incompatible app contract');

    expect(importModule).not.toHaveBeenCalled();
    expect(onStage).toHaveBeenLastCalledWith('check-manifest');
  });
});
