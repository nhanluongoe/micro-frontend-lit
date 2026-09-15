import { describe, expect, it } from 'vitest';

import {
  matchMicroAppRoute,
  validateMicroAppRoutes,
  type MicroAppRoute,
} from './micro-app-router';

const routes: MicroAppRoute[] = [
  {
    appId: 'product-details',
    path: '/products/:productId',
    manifestUrl: 'https://cdn.example.com/product-details/manifest.json',
  },
  {
    appId: 'featured-product',
    path: '/products/featured',
    manifestUrl: 'https://cdn.example.com/featured-product/manifest.json',
  },
];

describe('micro-app router', () => {
  it('matches dynamic parameters and preserves the complete URL', () => {
    const url = new URL(
      'https://shell.example.com/products/headphones%20001?source=list#reviews',
    );
    const match = matchMicroAppRoute(routes, url);

    expect(match?.route.appId).toBe('product-details');
    expect(match?.params).toEqual({ productId: 'headphones 001' });
    expect(match?.url).toBe(url);
  });

  it('prefers a static route over a dynamic route regardless of order', () => {
    const match = matchMicroAppRoute(
      routes,
      new URL('https://shell.example.com/products/featured'),
    );

    expect(match?.route.appId).toBe('featured-product');
    expect(match?.params).toEqual({});
  });

  it('supports one trailing slash and rejects non-matching paths', () => {
    expect(
      matchMicroAppRoute(
        routes,
        new URL('https://shell.example.com/products/headphones-001/'),
      )?.params.productId,
    ).toBe('headphones-001');
    expect(
      matchMicroAppRoute(
        routes,
        new URL('https://shell.example.com/products/headphones-001/reviews'),
      ),
    ).toBeUndefined();
  });

  it('rejects invalid, duplicate, ambiguous, and conflicting routes', () => {
    expect(() =>
      validateMicroAppRoutes([
        { ...routes[0], path: 'products/:productId' },
      ]),
    ).toThrow('path must be an absolute pathname');

    expect(() => validateMicroAppRoutes([routes[0], routes[0]])).toThrow(
      'Duplicate micro-app route',
    );

    expect(() =>
      validateMicroAppRoutes([
        routes[0],
        { ...routes[0], path: '/products/:sku' },
      ]),
    ).toThrow('Ambiguous micro-app route');

    expect(() =>
      validateMicroAppRoutes([
        routes[0],
        {
          ...routes[0],
          path: '/catalog/:productId',
          manifestUrl: 'https://other.example.com/manifest.json',
        },
      ]),
    ).toThrow('Conflicting manifest URLs');
  });
});
