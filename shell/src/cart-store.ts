import {
  COMMERCE_CONTRACT_VERSION,
  MAX_CART_ITEM_QUANTITY,
  type CartItemV1,
  type CartSnapshotV1,
} from '@micro-frontend-lit/micro-app-contract/commerce';

/** The shell's in-memory cart. A page refresh starts a new one. */
export class CartStore {
  // A Map keeps items in the order they were first added.
  private readonly quantities = new Map<string, number>();

  get itemCount(): number {
    let count = 0;

    for (const quantity of this.quantities.values()) {
      count += quantity;
    }

    return count;
  }

  /** Returns a new frozen copy, so a micro-app cannot change the cart through it. */
  createSnapshot(): CartSnapshotV1 {
    return Object.freeze({
      contractVersion: COMMERCE_CONTRACT_VERSION,
      items: Object.freeze(
        Array.from(this.quantities, ([productId, quantity]) =>
          Object.freeze({ productId, quantity }),
        ),
      ),
    });
  }

  addItem({ productId, quantity }: CartItemV1): void {
    const newQuantity = (this.quantities.get(productId) ?? 0) + quantity;

    // Reject instead of capping, so an accepted request always did what it asked.
    if (newQuantity > MAX_CART_ITEM_QUANTITY) {
      throw new Error(
        `The cart can hold at most ${MAX_CART_ITEM_QUANTITY} of ${productId}.`,
      );
    }

    this.quantities.set(productId, newQuantity);
  }

  updateItem({ productId, quantity }: CartItemV1): void {
    if (!this.quantities.has(productId)) {
      throw new Error(`${productId} is not in the cart.`);
    }

    if (quantity === 0) {
      this.quantities.delete(productId);
    } else {
      this.quantities.set(productId, quantity);
    }
  }

  clear(): void {
    this.quantities.clear();
  }
}
