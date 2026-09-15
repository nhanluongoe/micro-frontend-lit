import { describe, expect, it } from 'vitest';

import { parseProductDetailsAppData } from './app-data';

describe('product-details appData', () => {
  it('parses a valid product identifier', () => {
    expect(
      parseProductDetailsAppData({
        productId: 'headphones-001',
        ignoredByThisVersion: true,
      }),
    ).toEqual({ productId: 'headphones-001' });
  });

  it.each([
    undefined,
    null,
    [],
    {},
    { productId: '' },
    { productId: '../products' },
    { productId: 123 },
  ])('rejects invalid appData: %j', (value) => {
    expect(() => parseProductDetailsAppData(value)).toThrow(
      'Invalid product-details appData',
    );
  });
});
