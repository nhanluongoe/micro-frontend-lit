import { defineCustomElement } from 'vue';

import { MICRO_APP_ELEMENT } from './micro-app-manifest';
import ShoppingCart from './shopping-cart.vue';

export const ShoppingCartElement = defineCustomElement(ShoppingCart);

// Guard against duplicate registration during HMR or repeated host imports.
if (!customElements.get(MICRO_APP_ELEMENT)) {
  customElements.define(MICRO_APP_ELEMENT, ShoppingCartElement);
}

declare global {
  interface HTMLElementTagNameMap {
    'shopping-cart': InstanceType<typeof ShoppingCartElement>;
  }
}
