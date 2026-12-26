import {
  MICRO_APP_APP_DATA_CAPABILITY,
  MICRO_APP_NAVIGATION_CAPABILITY,
  SHELL_CONTRACT_NAME,
  SHELL_CONTRACT_VERSION,
  type MicroAppManifestV1,
} from '@micro-frontend-lit/micro-app-contract';
import { CART_CLEAR_CAPABILITY } from '@micro-frontend-lit/micro-app-contract/commerce';

export const MICRO_APP_ID = 'order-checkout';
export const MICRO_APP_ELEMENT = 'order-checkout';
export const MICRO_APP_JAVASCRIPT = 'main.js';
export const MICRO_APP_DEVELOPMENT_JAVASCRIPT = 'src/main.ts';

export function createMicroAppManifest(
  version: string,
  javascript: string = MICRO_APP_JAVASCRIPT,
): MicroAppManifestV1 {
  return {
    manifestVersion: 1,
    id: MICRO_APP_ID,
    version,
    element: MICRO_APP_ELEMENT,
    builtWith: ['Lit', 'Angular'],
    shellContract: {
      name: SHELL_CONTRACT_NAME,
      version: SHELL_CONTRACT_VERSION,
    },
    assets: {
      javascript: `./${javascript}`,
      // The styles are inside the JavaScript file.
      styles: [],
    },
    capabilities: {
      consumes: [MICRO_APP_APP_DATA_CAPABILITY, 'identity', 'auth'],
      requests: [MICRO_APP_NAVIGATION_CAPABILITY, CART_CLEAR_CAPABILITY],
    },
  };
}
