interface Product {
  id: string;
  name: string;
  category: string;
  description: string;
  price: string;
}

interface ProductListAppProps {
  onProductSelected: (productId: string) => void;
}

const products: readonly Product[] = [
  {
    id: 'headphones-001',
    name: 'Wireless Headphones',
    category: 'Audio',
    description: 'Comfortable over-ear headphones with active noise cancellation.',
    price: '$129.00',
  },
  {
    id: 'keyboard-002',
    name: 'Mechanical Keyboard',
    category: 'Accessories',
    description: 'Compact mechanical keyboard with quiet tactile switches.',
    price: '$89.00',
  },
  {
    id: 'monitor-003',
    name: '4K Monitor',
    category: 'Displays',
    description: 'A sharp 27-inch display designed for focused everyday work.',
    price: '$349.00',
  },
];

export function ProductListApp({
  onProductSelected,
}: ProductListAppProps) {
  return (
    <section className="product-list" aria-labelledby="product-list-title">
      <header className="product-list-header">
        <h1 id="product-list-title">Products</h1>
        <p>Select a product to view its details.</p>
      </header>

      <ul className="product-grid">
        {products.map((product) => (
          <li className="product-card" key={product.id}>
            <button
              type="button"
              aria-label={`View ${product.name}`}
              onClick={() => onProductSelected(product.id)}
            >
              <span className="product-category">{product.category}</span>
              <h2 className="product-name">{product.name}</h2>
              <p className="product-description">{product.description}</p>
              <p className="product-price">{product.price}</p>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
