import { describe, expect, it } from 'vitest';

import { matchMicroAppRoute, type MicroAppRoute } from './micro-app-router';

const createRoute = (appId: string, path: string): MicroAppRoute => ({
  appId,
  path,
  label: appId,
  manifestUrl: `https://cdn.example.com/${appId}/manifest.json`,
});
const routes = [
  createRoute('featured-product', '/products/featured'),
  createRoute('product-details', '/products/:productId'),
];
const match = (path: string) =>
  matchMicroAppRoute(routes, new URL(path, 'https://shell.example.com'));

describe('micro-app router', () => {
  it('reads parameters from the path and keeps the complete URL', () => {
    const result = match('/products/headphones%20001?source=list#reviews');

    expect(result?.route.appId).toBe('product-details');
    expect(result?.params).toEqual({ productId: 'headphones 001' });
    expect(result?.url.search).toBe('?source=list');
  });

  it('uses the first route that matches', () => {
    expect(match('/products/featured')?.route.appId).toBe('featured-product');
  });

  it('allows a trailing slash, and needs every segment to match', () => {
    expect(match('/products/headphones-001/')?.params.productId).toBe(
      'headphones-001',
    );
    expect(match('/products')).toBeUndefined();
    expect(match('/products/headphones-001/reviews')).toBeUndefined();
  });

  it('survives a malformed escape', () => {
    expect(match('/products/%zz')?.params.productId).toBe('%zz');
  });
});
