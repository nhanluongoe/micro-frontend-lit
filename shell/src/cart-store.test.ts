import { MAX_CART_ITEM_QUANTITY } from '@micro-frontend-lit/micro-app-contract/commerce';
import { describe, expect, it } from 'vitest';

import { CartStore } from './cart-store';

describe('CartStore', () => {
  it('merges repeated adds and keeps items in the order they were added', () => {
    const cart = new CartStore();
    cart.addItem({ productId: 'headphones-001', quantity: 1 });
    cart.addItem({ productId: 'keyboard-002', quantity: 2 });
    cart.addItem({ productId: 'headphones-001', quantity: 3 });

    expect(cart.itemCount).toBe(6);
    expect(cart.createSnapshot().items).toEqual([
      { productId: 'headphones-001', quantity: 4 },
      { productId: 'keyboard-002', quantity: 2 },
    ]);
  });

  it('rejects an add over the item limit and keeps the old quantity', () => {
    const cart = new CartStore();
    cart.addItem({
      productId: 'headphones-001',
      quantity: MAX_CART_ITEM_QUANTITY,
    });

    expect(() =>
      cart.addItem({ productId: 'headphones-001', quantity: 1 }),
    ).toThrow('at most 99 of headphones-001');
    expect(cart.itemCount).toBe(MAX_CART_ITEM_QUANTITY);
  });

  it('sets a quantity, removes at zero, and rejects unknown items', () => {
    const cart = new CartStore();
    cart.addItem({ productId: 'headphones-001', quantity: 5 });
    cart.updateItem({ productId: 'headphones-001', quantity: 2 });
    expect(cart.itemCount).toBe(2);

    cart.updateItem({ productId: 'headphones-001', quantity: 0 });
    expect(cart.createSnapshot().items).toEqual([]);

    expect(() =>
      cart.updateItem({ productId: 'headphones-001', quantity: 1 }),
    ).toThrow('is not in the cart');
  });

  it('clears every item', () => {
    const cart = new CartStore();
    cart.addItem({ productId: 'headphones-001', quantity: 1 });
    cart.addItem({ productId: 'keyboard-002', quantity: 2 });
    cart.clear();

    expect(cart.itemCount).toBe(0);
    expect(cart.createSnapshot().items).toEqual([]);
  });

  it('returns snapshots that cannot be used to change the cart', () => {
    const cart = new CartStore();
    cart.addItem({ productId: 'headphones-001', quantity: 1 });
    const { items } = cart.createSnapshot();

    expect(Object.isFrozen(items)).toBe(true);
    expect(Object.isFrozen(items[0])).toBe(true);
  });
});
