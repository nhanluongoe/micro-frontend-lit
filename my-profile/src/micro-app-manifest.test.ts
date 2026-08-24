import { describe, expect, it } from 'vitest';

import {
  createMicroAppManifest,
  MICRO_APP_ASSETS,
} from './micro-app-manifest';

describe('micro-app manifest', () => {
  it('describes the deployable assets and public DOM contract', () => {
    expect(createMicroAppManifest('0.1.0')).toEqual({
      manifestVersion: 1,
      id: 'my-profile',
      version: '0.1.0',
      element: 'my-profile',
      assets: {
        javascript: './main.js',
        styles: ['./main.css'],
      },
      capabilities: {
        consumes: ['identity:user', 'auth:status'],
        requests: ['profile:update'],
      },
      contract: {
        version: 1,
        properties: ['context', 'updateState'],
        events: ['profile-update-requested'],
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
});
