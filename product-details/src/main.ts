// React's hot reload needs this first. It is empty in a build.
import '@vitejs/plugin-react/preamble';

import { ProductDetailsElement } from './product-details.element';

customElements.define('product-details', ProductDetailsElement);
