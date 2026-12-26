import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { loadMicroApp } from './micro-app-loader';

const source = {
  appId: 'test-app',
  manifestUrl: 'https://registry.example.com/test-app.json',
};
const manifest = {
  contractVersion: 1,
  id: 'test-app',
  version: '0.1.0',
  element: 'test-micro-app',
  entry: './main.js',
  requests: [],
  builtWith: ['Lit'],
};

function serveManifest(body: unknown, init: Partial<Response> = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      // The server redirected to another address.
      url: 'https://cdn.example.com/test-app/micro-app-manifest.json',
      json: async () => body,
      ...init,
    })),
  );
}

describe('loadMicroApp', () => {
  const importModule = vi.fn();
  const onStage = vi.fn();
  const load = () => loadMicroApp(source, { importModule, onStage });

  beforeEach(() => {
    vi.resetAllMocks();
    serveManifest(manifest);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // This comes first, because an element cannot be unregistered.
  it('fails when the module does not register its element', async () => {
    await expect(load()).rejects.toThrow('did not register <test-micro-app>');
  });

  it('fetches, checks, imports, and creates the element', async () => {
    importModule.mockImplementation(async () => {
      customElements.define('test-micro-app', class extends HTMLElement {});
    });

    const loaded = await load();

    expect(fetch).toHaveBeenCalledWith(source.manifestUrl, {
      cache: 'no-store',
    });
    expect(onStage.mock.calls.flat()).toEqual([
      'fetch-manifest',
      'check-manifest',
      'import-module',
    ]);
    // Relative to where the manifest was found, not where it was requested.
    expect(importModule).toHaveBeenCalledWith(
      'https://cdn.example.com/test-app/main.js',
    );
    expect(loaded.element.localName).toBe('test-micro-app');
  });

  it('reports a manifest it cannot fetch', async () => {
    serveManifest(undefined, {
      ok: false,
      status: 404,
      statusText: 'Not Found',
    });

    await expect(load()).rejects.toThrow('404 Not Found');
    expect(onStage).toHaveBeenLastCalledWith('fetch-manifest');
  });

  it.each([
    [{ ...manifest, id: 'other-app' }, 'expected test-app, received other-app'],
    [{ ...manifest, contractVersion: 2 }, 'contractVersion must be 1'],
    [{ ...manifest, element: 'nohyphen' }, 'valid custom-element name'],
    [{ ...manifest, requests: 'navigation' }, 'requests must be an array'],
    [{ ...manifest, entry: '' }, 'entry must be a non-empty string'],
    [undefined, 'Unsupported micro-app manifest'],
  ])('runs no code when the manifest is wrong: %j', async (body, message) => {
    serveManifest(body);

    await expect(load()).rejects.toThrow(message);
    expect(importModule).not.toHaveBeenCalled();
    expect(onStage).toHaveBeenLastCalledWith('check-manifest');
  });
});
