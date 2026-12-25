import { MICRO_APP_NAVIGATION_CAPABILITY } from '@micro-frontend-lit/micro-app-contract';
import { describe, expect, it } from 'vitest';

import {
  createMicroAppManifest,
  MICRO_APP_ASSETS,
  MICRO_APP_DEVELOPMENT_ASSETS,
} from './micro-app-manifest';

describe('product-list manifest', () => {
  it('declares its assets and navigation capability', () => {
    expect(createMicroAppManifest('0.1.0')).toEqual({
      manifestVersion: 1,
      id: 'product-list',
      version: '0.1.0',
      element: 'product-list',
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
        consumes: [],
        requests: [MICRO_APP_NAVIGATION_CAPABILITY],
      },
    });
  });

  it('uses shared production and development asset names', () => {
    const productionManifest = createMicroAppManifest('2.0.0');
    const developmentManifest = createMicroAppManifest(
      '2.0.0',
      MICRO_APP_DEVELOPMENT_ASSETS,
    );

    expect(productionManifest.assets).toEqual({
      javascript: `./${MICRO_APP_ASSETS.javascript}`,
      styles: ['./main.css'],
    });
    expect(developmentManifest.assets).toEqual({
      javascript: './src/development.ts',
      styles: ['./src/main.css'],
    });
  });
});
