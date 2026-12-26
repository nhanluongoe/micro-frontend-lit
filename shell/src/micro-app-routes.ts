import type { MicroAppRoute } from './micro-app-router';

/** Every page of the shop. The addresses come from the shell's .env files. */
export function createMicroAppRoutes(
  environment: Partial<ImportMetaEnv>,
): MicroAppRoute[] {
  const routes = [
    {
      appId: 'product-list',
      path: '/products',
      manifestUrl: environment.VITE_PRODUCT_LIST_MANIFEST_URL,
      label: 'Products',
      inNavigation: true,
      inPurchaseFlow: true,
    },
    {
      appId: 'product-details',
      path: '/products/:productId',
      manifestUrl: environment.VITE_PRODUCT_DETAILS_MANIFEST_URL,
      label: 'Product details',
      inPurchaseFlow: true,
      createAppData: ({ params }) => ({ productId: params.productId }),
    },
    {
      appId: 'shopping-cart',
      path: '/cart',
      manifestUrl: environment.VITE_SHOPPING_CART_MANIFEST_URL,
      label: 'Cart',
      inNavigation: true,
      inPurchaseFlow: true,
      createAppData: ({ cart }) => ({ cart }),
    },
    {
      appId: 'order-checkout',
      path: '/checkout',
      manifestUrl: environment.VITE_ORDER_CHECKOUT_MANIFEST_URL,
      label: 'Checkout',
      inPurchaseFlow: true,
      createAppData: ({ cart }) => ({ cart }),
    },
    {
      appId: 'my-profile',
      path: '/profile',
      manifestUrl: environment.VITE_MY_PROFILE_MANIFEST_URL,
      label: 'My profile',
      inNavigation: true,
    },
  ] satisfies (Omit<MicroAppRoute, 'manifestUrl'> & { manifestUrl?: string })[];

  // Leave out a route whose address is not set.
  return routes.flatMap(({ manifestUrl, ...route }) =>
    manifestUrl ? [{ ...route, manifestUrl }] : [],
  );
}
