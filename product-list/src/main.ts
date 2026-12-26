// React's hot reload needs this first. It is empty in a build.
import '@vitejs/plugin-react/preamble';

import { ProductListElement } from './product-list.element';

customElements.define('product-list', ProductListElement);
