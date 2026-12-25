import {
  MICRO_APP_APP_DATA_CAPABILITY,
  MICRO_APP_NAVIGATION_CAPABILITY,
  SHELL_CONTRACT_NAME,
  SHELL_CONTRACT_VERSION,
  type MicroAppManifestV1,
} from '@micro-frontend-lit/micro-app-contract';
import { CART_ITEM_ADD_CAPABILITY } from '@micro-frontend-lit/micro-app-contract/commerce';

export const MICRO_APP_ID = 'product-details';
export const MICRO_APP_ELEMENT = 'product-details';
export const MICRO_APP_ASSETS = {
  javascript: 'main.js',
  styles: ['main.css'],
} as const;
export const MICRO_APP_DEVELOPMENT_ASSETS = {
  javascript: 'src/development.ts',
  styles: ['src/main.css'],
} as const;

export interface MicroAppAssetFiles {
  readonly javascript: string;
  readonly styles: readonly string[];
}

export function createMicroAppManifest(
  version: string,
  assetFiles: MicroAppAssetFiles = MICRO_APP_ASSETS,
): MicroAppManifestV1 {
  return {
    manifestVersion: 1,
    id: MICRO_APP_ID,
    version,
    element: MICRO_APP_ELEMENT,
    builtWith: ['Lit', 'React'],
    shellContract: {
      name: SHELL_CONTRACT_NAME,
      version: SHELL_CONTRACT_VERSION,
    },
    assets: {
      javascript: `./${assetFiles.javascript}`,
      styles: assetFiles.styles.map(
        (fileName): `./${string}` => `./${fileName}`,
      ),
    },
    capabilities: {
      consumes: [MICRO_APP_APP_DATA_CAPABILITY, 'auth'],
      requests: [MICRO_APP_NAVIGATION_CAPABILITY, CART_ITEM_ADD_CAPABILITY],
    },
  };
}
