import type { ShellContextV1 } from '@micro-frontend-lit/micro-app-contract';

import { findProduct } from './products';

interface ProductDetailsAppProps {
  productId: string;
  shellContext: ShellContextV1;
  onBack: () => void;
}

export function ProductDetailsApp({
  productId,
  shellContext,
  onBack,
}: ProductDetailsAppProps) {
  const product = findProduct(productId);

  if (!product) {
    return (
      <section className="product-details" aria-labelledby="product-title">
        <button className="back-button" type="button" onClick={onBack}>
          ← Back to products
        </button>
        <div className="empty-state" role="alert">
          <h1 id="product-title">Product not found</h1>
          <p>No product matches the identifier “{productId}”.</p>
        </div>
      </section>
    );
  }

  const isAuthenticated = shellContext.auth.status === 'authenticated';

  return (
    <article className="product-details" aria-labelledby="product-title">
      <button className="back-button" type="button" onClick={onBack}>
        ← Back to products
      </button>

      <div className="product-layout">
        <div className="product-visual" aria-hidden="true">
          <span>{product.category}</span>
        </div>

        <div className="product-content">
          <p className="product-category">{product.category}</p>
          <h1 id="product-title">{product.name}</h1>
          <p className="product-description">{product.description}</p>
          <p className="product-price">{product.price}</p>
          <p className="product-inventory">{product.inventory}</p>

          <h2>Highlights</h2>
          <ul>
            {product.features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>

          <p className="customer-status" aria-live="polite">
            {isAuthenticated
              ? `Signed in as ${shellContext.identity.user?.name ?? 'customer'}.`
              : 'Browsing as a guest.'}
          </p>
        </div>
      </div>
    </article>
  );
}

interface ProductDetailsErrorProps {
  message: string;
  onBack: () => void;
}

export function ProductDetailsError({
  message,
  onBack,
}: ProductDetailsErrorProps) {
  return (
    <section className="product-details" aria-labelledby="product-title">
      <button className="back-button" type="button" onClick={onBack}>
        ← Back to products
      </button>
      <div className="empty-state" role="alert">
        <h1 id="product-title">Unable to display product details</h1>
        <p>{message}</p>
      </div>
    </section>
  );
}
