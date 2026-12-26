import { defineCustomElement } from 'vue';

import ShoppingCart from './shopping-cart.vue';

/** Vue provides the custom element itself, so this app has no wrapper. */
const ShoppingCartElement = defineCustomElement(ShoppingCart);

customElements.define('shopping-cart', ShoppingCartElement);

declare global {
  interface HTMLElementTagNameMap {
    'shopping-cart': InstanceType<typeof ShoppingCartElement>;
  }
}
