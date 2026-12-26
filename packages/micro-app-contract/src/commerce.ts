/**
 * The shop's part of the contract, published as `micro-app-contract/commerce`.
 * A shell without a cart can use the rest without this file.
 */
import { createRequestEvent } from './request-event.ts';

/** Adds to what is already in the cart. */
export const CART_ITEM_ADD_REQUESTED = 'cart-item-add-requested' as const;
/** Sets the total for an item that is in the cart. Zero removes it. */
export const CART_ITEM_UPDATE_REQUESTED =
  'cart-item-update-requested' as const;
/** Empties the cart, for example once an order is placed. */
export const CART_CLEAR_REQUESTED = 'cart-clear-requested' as const;

export const MAX_CART_ITEM_QUANTITY = 99;

export interface CartItemV1 {
  readonly productId: string;
  readonly quantity: number;
}

/** The cart as the shell shows it to micro-apps. They cannot change it. */
export interface CartSnapshotV1 {
  readonly items: readonly CartItemV1[];
}

/** For micro-apps: these three ask the shell to change the cart. */
export function createCartItemAddRequestEvent(
  item: CartItemV1,
): CustomEvent<CartItemV1> {
  return createRequestEvent(CART_ITEM_ADD_REQUESTED, item);
}

export function createCartItemUpdateRequestEvent(
  item: CartItemV1,
): CustomEvent<CartItemV1> {
  return createRequestEvent(CART_ITEM_UPDATE_REQUESTED, item);
}

export function createCartClearRequestEvent(): CustomEvent<null> {
  return createRequestEvent(CART_CLEAR_REQUESTED, null);
}

/** For the shell: checks the item in a request before acting on it. */
export function parseCartItem(
  value: unknown,
  minimumQuantity: 0 | 1,
): CartItemV1 {
  const { productId, quantity } = (value ?? {}) as Record<string, unknown>;

  if (
    typeof productId !== 'string' ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(productId)
  ) {
    throw new Error('Invalid cart item: productId must be a product identifier.');
  }

  if (
    typeof quantity !== 'number' ||
    !Number.isInteger(quantity) ||
    quantity < minimumQuantity ||
    quantity > MAX_CART_ITEM_QUANTITY
  ) {
    throw new Error(
      `Invalid cart item: quantity must be a whole number from ${minimumQuantity} to ${MAX_CART_ITEM_QUANTITY}.`,
    );
  }

  return { productId, quantity };
}
