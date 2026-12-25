import { describe, expect, it } from 'vitest';

import {
  createMicroAppManifest,
  MICRO_APP_ASSETS,
  MICRO_APP_DEVELOPMENT_ASSETS,
} from './micro-app-manifest';

describe('micro-app manifest', () => {
  it('describes the deployable assets and supported shell contract', () => {
    expect(createMicroAppManifest('0.1.0')).toEqual({
      manifestVersion: 1,
      id: 'my-profile',
      version: '0.1.0',
      element: 'my-profile',
      builtWith: ['Lit', 'React'],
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
    });
  });

  it('uses the shared build asset names', () => {
    const manifest = createMicroAppManifest('2.4.1');

    expect(manifest.version).toBe('2.4.1');
    expect(manifest.assets.javascript).toBe(`./${MICRO_APP_ASSETS.javascript}`);
    expect(manifest.assets.styles).toEqual(
      MICRO_APP_ASSETS.styles.map((fileName) => `./${fileName}`),
    );
  });

  it('can describe source assets served by the development server', () => {
    const manifest = createMicroAppManifest(
      '0.1.0',
      MICRO_APP_DEVELOPMENT_ASSETS,
    );

    expect(manifest.assets).toEqual({
      javascript: './src/development.ts',
      styles: ['./src/main.css'],
    });
  });
});
