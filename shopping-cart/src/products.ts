export interface Product {
  name: string;
  priceInCents: number;
}

// The cart holds only identifiers and quantities, so this app looks up the rest.
const products = new Map<string, Product>([
  ['headphones-001', { name: 'Wireless Headphones', priceInCents: 12_900 }],
  ['keyboard-002', { name: 'Mechanical Keyboard', priceInCents: 8_900 }],
  ['monitor-003', { name: '4K Monitor', priceInCents: 34_900 }],
]);

export function findProduct(productId: string): Product | undefined {
  return products.get(productId);
}

const priceFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

export function formatPrice(priceInCents: number): string {
  return priceFormat.format(priceInCents / 100);
}
