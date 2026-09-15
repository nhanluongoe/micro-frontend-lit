export interface Product {
  id: string;
  name: string;
  category: string;
  description: string;
  price: string;
  inventory: string;
  features: readonly string[];
}

const products: readonly Product[] = [
  {
    id: 'headphones-001',
    name: 'Wireless Headphones',
    category: 'Audio',
    description:
      'Comfortable over-ear headphones with active noise cancellation.',
    price: '$129.00',
    inventory: 'In stock',
    features: [
      'Up to 30 hours of battery life',
      'Active noise cancellation',
      'USB-C fast charging',
    ],
  },
  {
    id: 'keyboard-002',
    name: 'Mechanical Keyboard',
    category: 'Accessories',
    description: 'Compact mechanical keyboard with quiet tactile switches.',
    price: '$89.00',
    inventory: 'In stock',
    features: [
      'Hot-swappable tactile switches',
      'Compact 75% layout',
      'Detachable USB-C cable',
    ],
  },
  {
    id: 'monitor-003',
    name: '4K Monitor',
    category: 'Displays',
    description: 'A sharp 27-inch display designed for focused everyday work.',
    price: '$349.00',
    inventory: 'Only 4 left',
    features: [
      '27-inch 4K IPS panel',
      'USB-C power delivery',
      'Height-adjustable stand',
    ],
  },
];

export function findProduct(productId: string): Product | undefined {
  return products.find((product) => product.id === productId);
}
