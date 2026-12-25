import { ProductArt } from './product-art';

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
        <p>Choose one to see its details and add it to your cart.</p>
      </header>

      <ul className="product-grid">
        {products.map((product) => (
          <li className="product-card" key={product.id}>
            <ProductArt productId={product.id} />
            <h2 className="product-name">
              <button
                type="button"
                aria-label={`View ${product.name}`}
                onClick={() => onProductSelected(product.id)}
              >
                {product.name}
              </button>
            </h2>
            <p className="product-category">{product.category}</p>
            <p className="product-description">{product.description}</p>
            <p className="product-price">{product.price}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
