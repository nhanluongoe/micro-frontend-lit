import {
  parseCartSnapshot,
  type CartSnapshotV1,
} from '@micro-frontend-lit/micro-app-contract/commerce';

export interface OrderCheckoutAppData {
  cart: CartSnapshotV1;
}

export function parseOrderCheckoutAppData(value: unknown): OrderCheckoutAppData {
  // Validate appData locally because it crosses the shell-to-micro-app boundary as unknown.
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Invalid order-checkout appData: expected an object.');
  }

  return { cart: parseCartSnapshot((value as Record<string, unknown>).cart) };
}
