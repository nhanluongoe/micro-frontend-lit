export interface ProductDetailsAppData {
  productId: string;
}

export function parseProductDetailsAppData(
  value: unknown,
): ProductDetailsAppData {
  // Validate appData locally because it crosses the shell-to-micro-app boundary as unknown.
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(
      'Invalid product-details appData: expected an object.',
    );
  }

  const productId = (value as Record<string, unknown>).productId;

  if (
    typeof productId !== 'string' ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(productId)
  ) {
    throw new Error(
      'Invalid product-details appData: productId must be a non-empty product identifier.',
    );
  }

  return { productId };
}
