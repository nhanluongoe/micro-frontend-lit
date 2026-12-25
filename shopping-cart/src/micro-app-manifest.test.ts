import {
  MICRO_APP_APP_DATA_CAPABILITY,
  MICRO_APP_NAVIGATION_CAPABILITY,
  parseMicroAppManifest,
} from '@micro-frontend-lit/micro-app-contract';
import { CART_ITEM_UPDATE_CAPABILITY } from '@micro-frontend-lit/micro-app-contract/commerce';
import { describe, expect, it } from 'vitest';

import {
  createMicroAppManifest,
  MICRO_APP_DEVELOPMENT_JAVASCRIPT,
} from './micro-app-manifest';

describe('shopping-cart manifest', () => {
  it('requests cart updates but not cart adds', () => {
    const manifest = createMicroAppManifest('0.1.0');

    expect(parseMicroAppManifest(manifest)).toEqual(manifest);
    expect(manifest.id).toBe('shopping-cart');
    expect(manifest.capabilities).toEqual({
      consumes: [MICRO_APP_APP_DATA_CAPABILITY],
      requests: [MICRO_APP_NAVIGATION_CAPABILITY, CART_ITEM_UPDATE_CAPABILITY],
    });
  });

  it('points at the bundle in production and the source in development', () => {
    expect(createMicroAppManifest('0.1.0').assets).toEqual({
      javascript: './main.js',
      styles: [],
    });
    expect(
      createMicroAppManifest('0.1.0', MICRO_APP_DEVELOPMENT_JAVASCRIPT).assets,
    ).toEqual({ javascript: './src/main.ts', styles: [] });
  });
});
