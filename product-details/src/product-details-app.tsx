import type { ShellContextV1 } from '@micro-frontend-lit/micro-app-contract';

import { useState } from 'react';

import { ProductArt } from './product-art';
import { findProduct } from './products';

interface ProductDetailsAppProps {
  productId: string;
  shellContext: ShellContextV1;
  onBack: () => void;
  /** Returns false when the shell rejects the request. */
  onAddToCart: (productId: string) => boolean;
}

export function ProductDetailsApp({
  productId,
  shellContext,
  onBack,
  onAddToCart,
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
        <ProductArt productId={product.id} />

        <div className="product-content">
          <h1 id="product-title">{product.name}</h1>
          <p className="product-category">{product.category}</p>
          <p className="product-description">{product.description}</p>

          <div className="product-purchase">
            <div className="product-offer">
              <p className="product-price">{product.price}</p>
              <p className="product-inventory">{product.inventory}</p>
            </div>
            {/* The key clears the last result when the shell shows another product. */}
            <AddToCart
              key={product.id}
              productName={product.name}
              isAuthenticated={isAuthenticated}
              onAdd={() => onAddToCart(product.id)}
            />
            <p className="customer-status" aria-live="polite">
              {isAuthenticated
                ? `Signed in as ${shellContext.identity.user?.name ?? 'customer'}.`
                : 'Browsing as a guest.'}
            </p>
          </div>

          <h2>Highlights</h2>
          <ul>
            {product.features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
}

interface AddToCartProps {
  productName: string;
  isAuthenticated: boolean;
  onAdd: () => boolean;
}

function AddToCart({ productName, isAuthenticated, onAdd }: AddToCartProps) {
  const [result, setResult] = useState<'added' | 'rejected'>();
  const isRejected = isAuthenticated && result === 'rejected';
  let message = '';

  if (!isAuthenticated) {
    message = 'Sign in to add this to your cart.';
  } else if (result === 'added') {
    message = `${productName} added to cart.`;
  } else if (result === 'rejected') {
    message = `${productName} could not be added.`;
  }

  return (
    <div className="add-to-cart">
      <button
        className="add-to-cart-button"
        type="button"
        disabled={!isAuthenticated}
        onClick={() => setResult(onAdd() ? 'added' : 'rejected')}
      >
        Add to cart
      </button>
      <p
        className={[
          'add-to-cart-result',
          !isAuthenticated && 'add-to-cart-result--hint',
          isRejected && 'add-to-cart-result--error',
        ]
          .filter(Boolean)
          .join(' ')}
        role="status"
      >
        {message}
      </p>
    </div>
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
