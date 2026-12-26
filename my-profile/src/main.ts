// React's hot reload needs this first. It is empty in a build.
import '@vitejs/plugin-react/preamble';

import { MyProfileElement } from './my-profile.element';

customElements.define('my-profile', MyProfileElement);
