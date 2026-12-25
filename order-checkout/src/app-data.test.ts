import { COMMERCE_CONTRACT_VERSION } from '@micro-frontend-lit/micro-app-contract/commerce';
import { describe, expect, it } from 'vitest';

import { parseOrderCheckoutAppData } from './app-data';

describe('order-checkout appData', () => {
  it('parses a valid cart and ignores unknown fields', () => {
    const cart = {
      contractVersion: COMMERCE_CONTRACT_VERSION,
      items: [{ productId: 'headphones-001', quantity: 2 }],
    };

    expect(
      parseOrderCheckoutAppData({ cart, ignoredByThisVersion: true }),
    ).toEqual({ cart });
  });

  it.each([undefined, null, [], {}, { cart: { items: [] } }])(
    'rejects invalid appData: %j',
    (value) => {
      expect(() => parseOrderCheckoutAppData(value)).toThrow('Invalid');
    },
  );
});
