import { describe, expect, it } from 'vitest';

import { createMicroAppRoutes } from './micro-app-routes';

describe('shell micro-app routes', () => {
  it('maps named environment values to shell-owned routes', () => {
    expect(
      createMicroAppRoutes({
        VITE_PRODUCT_LIST_MANIFEST_URL:
          ' https://cdn.example.com/product-list/manifest.json ',
        VITE_MY_PROFILE_MANIFEST_URL:
          'https://cdn.example.com/my-profile/manifest.json',
      }),
    ).toEqual([
      {
        appId: 'product-list',
        path: '/products',
        manifestUrl: 'https://cdn.example.com/product-list/manifest.json',
        navigationLabel: 'Products',
      },
      {
        appId: 'my-profile',
        path: '/profile',
        manifestUrl: 'https://cdn.example.com/my-profile/manifest.json',
        navigationLabel: 'My profile',
      },
    ]);
  });

  it('omits routes without a configured manifest URL', () => {
    expect(createMicroAppRoutes({})).toEqual([]);
  });
});
