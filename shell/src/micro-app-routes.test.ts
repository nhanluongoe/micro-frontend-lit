import { describe, expect, it } from 'vitest';

import { createMicroAppRoutes } from './micro-app-routes';

describe('shell micro-app routes', () => {
  it('maps named environment values to shell-owned routes', () => {
    expect(
      createMicroAppRoutes({
        VITE_PRODUCT_LIST_MANIFEST_URL:
          'https://cdn.example.com/product-list/manifest.json',
        VITE_PRODUCT_DETAILS_MANIFEST_URL:
          'https://cdn.example.com/product-details/manifest.json',
        VITE_MY_PROFILE_MANIFEST_URL:
          'https://cdn.example.com/my-profile/manifest.json',
        VITE_SHOPPING_CART_MANIFEST_URL:
          'https://cdn.example.com/shopping-cart/manifest.json',
        VITE_ORDER_CHECKOUT_MANIFEST_URL:
          'https://cdn.example.com/order-checkout/manifest.json',
      }),
    ).toEqual([
      {
        appId: 'product-list',
        path: '/products',
        manifestUrl: 'https://cdn.example.com/product-list/manifest.json',
        label: 'Products',
        inNavigation: true,
        inPurchaseFlow: true,
      },
      {
        appId: 'product-details',
        path: '/products/:productId',
        manifestUrl: 'https://cdn.example.com/product-details/manifest.json',
        label: 'Product details',
        inPurchaseFlow: true,
        createAppData: expect.any(Function),
      },
      {
        appId: 'shopping-cart',
        path: '/cart',
        manifestUrl: 'https://cdn.example.com/shopping-cart/manifest.json',
        label: 'Cart',
        inNavigation: true,
        inPurchaseFlow: true,
        createAppData: expect.any(Function),
      },
      {
        appId: 'order-checkout',
        path: '/checkout',
        manifestUrl: 'https://cdn.example.com/order-checkout/manifest.json',
        label: 'Checkout',
        inPurchaseFlow: true,
        createAppData: expect.any(Function),
      },
      {
        appId: 'my-profile',
        path: '/profile',
        manifestUrl: 'https://cdn.example.com/my-profile/manifest.json',
        label: 'My profile',
        inNavigation: true,
      },
    ]);

    const productDetailsRoute = createMicroAppRoutes({
      VITE_PRODUCT_DETAILS_MANIFEST_URL:
        'https://cdn.example.com/product-details/manifest.json',
    })[0];

    expect(
      productDetailsRoute.createAppData?.({
        params: { productId: 'headphones-001' },
        url: new URL('https://shell.example.com/products/headphones-001'),
        cart: { items: [] },
      }),
    ).toEqual({ productId: 'headphones-001' });
  });

  it('omits routes without a configured manifest URL', () => {
    expect(createMicroAppRoutes({})).toEqual([]);
  });
});
