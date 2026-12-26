import {
  MICRO_APP_NAVIGATION_REQUESTED,
  parseMicroAppNavigationRequestedDetail,
} from '@micro-frontend-lit/micro-app-contract';
import {
  CART_CLEAR_REQUESTED,
  CART_ITEM_ADD_REQUESTED,
  CART_ITEM_UPDATE_REQUESTED,
  parseCartItem,
} from '@micro-frontend-lit/micro-app-contract/commerce';

import type { CartStore } from './cart-store';

export interface RequestHandler {
  /** Completes "cannot … while inactive" and "is not allowed to …". */
  action: string;
  /** Does what was asked, or throws to refuse. */
  handle: (detail: unknown, requestedBy: string) => void;
}

/** The parts of the shell that a request can reach. */
export interface RequestContext {
  cart: CartStore;
  isSignedIn: () => boolean;
  navigate: (to: string, requestedBy: string) => void;
  /** Call this after changing the cart, with a message for the user. */
  cartChanged: (message: string) => void;
}

/** Everything a micro-app can ask the shell to do, by the name of its event. */
export function createRequestHandlers({
  cart,
  isSignedIn,
  navigate,
  cartChanged,
}: RequestContext): Record<string, RequestHandler> {
  return {
    [MICRO_APP_NAVIGATION_REQUESTED]: {
      action: 'request navigation',
      handle: (detail, requestedBy) =>
        navigate(parseMicroAppNavigationRequestedDetail(detail).to, requestedBy),
    },

    [CART_ITEM_ADD_REQUESTED]: {
      action: 'add cart items',
      handle: (detail) => {
        // Micro-apps may disable their own buttons, but the shell owns this rule.
        if (!isSignedIn()) {
          throw new Error('Sign in to add items to the cart.');
        }

        const item = parseCartItem(detail, 1);
        cart.addItem(item);
        cartChanged(`Added ${item.quantity} × ${item.productId} to the cart.`);
      },
    },

    [CART_ITEM_UPDATE_REQUESTED]: {
      action: 'update cart items',
      handle: (detail) => {
        const item = parseCartItem(detail, 0);
        cart.updateItem(item);
        cartChanged(
          item.quantity === 0
            ? `Removed ${item.productId} from the cart.`
            : `Changed ${item.productId} to ${item.quantity} in the cart.`,
        );
      },
    },

    [CART_CLEAR_REQUESTED]: {
      action: 'clear the cart',
      handle: (_detail, requestedBy) => {
        cart.clear();
        cartChanged(`The cart was cleared by ${requestedBy}.`);
      },
    },
  };
}
