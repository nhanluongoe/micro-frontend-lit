import { MICRO_APP_ELEMENT } from './micro-app-manifest';
import { OrderCheckoutElement } from './order-checkout.element';

// Guard against duplicate registration during HMR or repeated host imports.
if (!customElements.get(MICRO_APP_ELEMENT)) {
  customElements.define(MICRO_APP_ELEMENT, OrderCheckoutElement);
}

export { OrderCheckoutElement } from './order-checkout.element';
