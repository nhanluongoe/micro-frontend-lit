import { ProductListElement } from './product-list.element';
import { MICRO_APP_ELEMENT } from './micro-app-manifest';
import './main.css';

// Guard against duplicate registration during HMR or repeated host imports.
if (!customElements.get(MICRO_APP_ELEMENT)) {
  customElements.define(MICRO_APP_ELEMENT, ProductListElement);
}

export { ProductListElement } from './product-list.element';
