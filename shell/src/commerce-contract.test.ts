import {
  COMMERCE_CONTRACT_VERSION,
  createCartItemAddRequestEvent,
  parseCartItemAddRequestedDetail,
  parseCartItemUpdateRequestedDetail,
  parseCartSnapshot,
} from '@micro-frontend-lit/micro-app-contract/commerce';
import { describe, expect, it } from 'vitest';

const validDetail = {
  contractVersion: COMMERCE_CONTRACT_VERSION,
  productId: 'headphones-001',
  quantity: 1,
};

describe('commerce contract', () => {
  it('creates cancelable events that cross shadow DOM boundaries', () => {
    const event = createCartItemAddRequestEvent({
      productId: 'headphones-001',
      quantity: 1,
    });

    expect(event.type).toBe('cart-item-add-requested');
    expect(event.detail).toEqual(validDetail);
    expect([event.bubbles, event.composed, event.cancelable]).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('keeps only known fields', () => {
    expect(
      parseCartItemAddRequestedDetail({ ...validDetail, price: 0 }),
    ).toEqual(validDetail);
  });

  it.each([
    undefined,
    [],
    { ...validDetail, contractVersion: 2 },
    { ...validDetail, productId: '../products' },
    { ...validDetail, quantity: 0 },
    { ...validDetail, quantity: 1.5 },
    { ...validDetail, quantity: 100 },
    { ...validDetail, quantity: '1' },
    { ...validDetail, quantity: Number.NaN },
  ])('rejects an invalid add request: %j', (detail) => {
    expect(() => parseCartItemAddRequestedDetail(detail)).toThrow(
      'Invalid cart add request',
    );
  });

  it('accepts zero only in update requests', () => {
    expect(
      parseCartItemUpdateRequestedDetail({ ...validDetail, quantity: 0 })
        .quantity,
    ).toBe(0);
    expect(() =>
      parseCartItemUpdateRequestedDetail({ ...validDetail, quantity: -1 }),
    ).toThrow('whole number from 0 to 99');
  });

  it('validates every item of a snapshot', () => {
    const snapshot = {
      contractVersion: COMMERCE_CONTRACT_VERSION,
      items: [{ productId: 'headphones-001', quantity: 2 }],
    };

    expect(parseCartSnapshot(snapshot)).toEqual(snapshot);
    expect(() =>
      parseCartSnapshot({ ...snapshot, items: [{ productId: 'x' }] }),
    ).toThrow('Invalid cart snapshot');
    expect(() => parseCartSnapshot({ ...snapshot, items: {} })).toThrow(
      'items must be an array',
    );
  });
});
