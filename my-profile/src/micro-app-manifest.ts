import { PROFILE_UPDATE_REQUESTED } from './contract.ts';

export const MICRO_APP_ID = 'my-profile';
export const MICRO_APP_ELEMENT = 'my-profile';
export const MICRO_APP_ASSETS = {
  javascript: 'main.js',
  styles: ['main.css'],
} as const;

export interface MicroAppManifest {
  manifestVersion: 1;
  id: string;
  version: string;
  element: string;
  assets: {
    javascript: `./${string}`;
    styles: `./${string}`[];
  };
  capabilities: {
    consumes: string[];
    requests: string[];
  };
  contract: {
    version: 1;
    properties: string[];
    events: string[];
  };
}

export function createMicroAppManifest(version: string): MicroAppManifest {
  return {
    manifestVersion: 1,
    id: MICRO_APP_ID,
    version,
    element: MICRO_APP_ELEMENT,
    assets: {
      javascript: `./${MICRO_APP_ASSETS.javascript}`,
      styles: MICRO_APP_ASSETS.styles.map(
        (fileName): `./${string}` => `./${fileName}`,
      ),
    },
    capabilities: {
      consumes: ['identity:user', 'auth:status'],
      requests: ['profile:update'],
    },
    contract: {
      version: 1,
      properties: ['context', 'updateState'],
      events: [PROFILE_UPDATE_REQUESTED],
    },
  };
}
