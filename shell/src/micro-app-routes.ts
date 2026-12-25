import type { MicroAppRoute } from './micro-app-router';
import { createOptionalRoute } from './util/routes-util';

interface MicroAppEnvironment {
  readonly VITE_MY_PROFILE_MANIFEST_URL?: string;
  readonly VITE_ORDER_CHECKOUT_MANIFEST_URL?: string;
  readonly VITE_PRODUCT_DETAILS_MANIFEST_URL?: string;
  readonly VITE_PRODUCT_LIST_MANIFEST_URL?: string;
  readonly VITE_SHOPPING_CART_MANIFEST_URL?: string;
}

export function createMicroAppRoutes(
  environment: MicroAppEnvironment,
): MicroAppRoute[] {
  return [
    createOptionalRoute(environment.VITE_PRODUCT_LIST_MANIFEST_URL, {
      appId: 'product-list',
      path: '/products',
      navigationLabel: 'Products',
      inPurchaseFlow: true,
    }),
    createOptionalRoute(environment.VITE_PRODUCT_DETAILS_MANIFEST_URL, {
      appId: 'product-details',
      path: '/products/:productId',
      mapLabel: 'Product details',
      inPurchaseFlow: true,
      createAppData: ({ params }) => ({
        productId: params.productId,
      }),
    }),
    createOptionalRoute(environment.VITE_SHOPPING_CART_MANIFEST_URL, {
      appId: 'shopping-cart',
      path: '/cart',
      navigationLabel: 'Cart',
      inPurchaseFlow: true,
      createAppData: ({ cart }) => ({ cart }),
    }),
    createOptionalRoute(environment.VITE_ORDER_CHECKOUT_MANIFEST_URL, {
      appId: 'order-checkout',
      path: '/checkout',
      mapLabel: 'Checkout',
      inPurchaseFlow: true,
      createAppData: ({ cart }) => ({ cart }),
    }),
    createOptionalRoute(environment.VITE_MY_PROFILE_MANIFEST_URL, {
      appId: 'my-profile',
      path: '/profile',
      navigationLabel: 'My profile',
    }),
  ].filter((route): route is MicroAppRoute => route !== undefined);
}
