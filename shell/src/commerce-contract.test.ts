import {
  createCartItemAddRequestEvent,
  parseCartItem,
} from '@micro-frontend-lit/micro-app-contract/commerce';
import { describe, expect, it } from 'vitest';

const item = { productId: 'headphones-001', quantity: 1 };

describe('commerce contract', () => {
  it('creates cancelable events that cross shadow DOM boundaries', () => {
    const event = createCartItemAddRequestEvent(item);

    expect(event.type).toBe('cart-item-add-requested');
    expect(event.detail).toEqual(item);
    expect([event.bubbles, event.composed, event.cancelable]).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('keeps only known fields', () => {
    expect(parseCartItem({ ...item, price: 0 }, 1)).toEqual(item);
  });

  it.each([
    undefined,
    [],
    { ...item, productId: '../products' },
    { ...item, quantity: 0 },
    { ...item, quantity: 1.5 },
    { ...item, quantity: 100 },
    { ...item, quantity: '1' },
    { ...item, quantity: Number.NaN },
  ])('rejects an invalid item: %j', (value) => {
    expect(() => parseCartItem(value, 1)).toThrow('Invalid cart item');
  });

  it('accepts zero only when asked to', () => {
    expect(parseCartItem({ ...item, quantity: 0 }, 0).quantity).toBe(0);
    expect(() => parseCartItem({ ...item, quantity: -1 }, 0)).toThrow(
      'whole number from 0 to 99',
    );
  });
});
