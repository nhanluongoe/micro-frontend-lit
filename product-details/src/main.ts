import { ProductDetailsElement } from './product-details.element';
import { MICRO_APP_ELEMENT } from './micro-app-manifest';
import './main.css';

// Guard against duplicate registration during HMR or repeated host imports.
if (!customElements.get(MICRO_APP_ELEMENT)) {
  customElements.define(MICRO_APP_ELEMENT, ProductDetailsElement);
}

export { ProductDetailsElement } from './product-details.element';
