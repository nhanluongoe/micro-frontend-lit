import { parseMicroAppManifest } from '@micro-frontend-lit/micro-app-contract';
import { describe, expect, it } from 'vitest';

import { resolveMicroAppAsset } from './micro-app-loader';

const validManifest = {
  manifestVersion: 1,
  id: 'example-app',
  version: '0.1.0',
  element: 'example-app',
  shellContract: {
    name: 'commerce-shell',
    version: 1,
  },
  assets: {
    javascript: './main.js',
    styles: ['./main.css'],
  },
  capabilities: {
    consumes: ['identity', 'auth'],
    requests: [],
  },
};

describe('micro-app manifest platform contract', () => {
  it('parses a valid v1 manifest', () => {
    expect(parseMicroAppManifest(validManifest)).toEqual(validManifest);
  });

  it('keeps an optional list of libraries and rejects a malformed one', () => {
    const manifest = { ...validManifest, builtWith: ['Lit', 'React'] };

    expect(parseMicroAppManifest(manifest)).toEqual(manifest);
    expect(parseMicroAppManifest(validManifest)).not.toHaveProperty('builtWith');
    expect(() =>
      parseMicroAppManifest({ ...validManifest, builtWith: 'React' }),
    ).toThrow('builtWith must be an array');
  });

  it('rejects unsupported manifest versions and invalid element names', () => {
    expect(() =>
      parseMicroAppManifest({ ...validManifest, manifestVersion: 2 }),
    ).toThrow('manifestVersion must be 1');

    expect(() =>
      parseMicroAppManifest({ ...validManifest, element: 'invalidname' }),
    ).toThrow('valid custom-element name');
  });

  it('rejects micro-apps targeting another shell contract', () => {
    expect(() =>
      parseMicroAppManifest({
        ...validManifest,
        shellContract: { name: 'another-shell', version: 1 },
      }),
    ).toThrow('expected commerce-shell');
  });

  it('resolves assets relative to the final manifest URL', () => {
    expect(
      resolveMicroAppAsset(
        './main.js',
        'https://cdn.example.com/example-app/0.1.0/micro-app-manifest.json',
      ),
    ).toBe('https://cdn.example.com/example-app/0.1.0/main.js');
  });

  it('rejects non-web asset protocols', () => {
    expect(() =>
      resolveMicroAppAsset('javascript:alert(1)', 'https://example.com/app.json'),
    ).toThrow('Unsupported micro-app asset protocol');
  });
});
