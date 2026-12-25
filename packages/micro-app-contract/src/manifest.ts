import {
  SHELL_CONTRACT_NAME,
  SHELL_CONTRACT_VERSION,
} from './context.ts';

export interface MicroAppManifestV1 {
  manifestVersion: 1;
  id: string;
  version: string;
  element: string;
  /** Names of the libraries behind the app. Descriptive only: shells may display it. */
  builtWith?: string[];
  shellContract: {
    name: typeof SHELL_CONTRACT_NAME;
    version: typeof SHELL_CONTRACT_VERSION;
  };
  assets: {
    javascript: string;
    styles: string[];
  };
  capabilities: {
    consumes: string[];
    requests: string[];
  };
}

function expectRecord(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`Invalid micro-app manifest: ${path} must be an object.`);
  }

  return value as Record<string, unknown>;
}

function expectString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(
      `Invalid micro-app manifest: ${path} must be a non-empty string.`,
    );
  }

  return value;
}

function expectStringArray(value: unknown, path: string): string[] {
  if (!Array.isArray(value)) {
    throw new Error(`Invalid micro-app manifest: ${path} must be an array.`);
  }

  return value.map((item, index) =>
    expectString(item, `${path}[${index}]`),
  );
}

export function parseMicroAppManifest(value: unknown): MicroAppManifestV1 {
  // Treat remotely fetched manifests as untrusted input and retain only validated fields.
  const manifest = expectRecord(value, 'root');

  if (manifest.manifestVersion !== 1) {
    throw new Error(
      'Unsupported micro-app manifest: manifestVersion must be 1.',
    );
  }

  const shellContract = expectRecord(manifest.shellContract, 'shellContract');

  if (shellContract.name !== SHELL_CONTRACT_NAME) {
    throw new Error(
      `Unsupported shell contract: expected ${SHELL_CONTRACT_NAME}.`,
    );
  }

  if (shellContract.version !== SHELL_CONTRACT_VERSION) {
    throw new Error(
      `Unsupported shell contract version: expected ${SHELL_CONTRACT_VERSION}.`,
    );
  }

  const assets = expectRecord(manifest.assets, 'assets');
  const capabilities = expectRecord(manifest.capabilities, 'capabilities');
  const element = expectString(manifest.element, 'element');

  if (!/^[a-z][.0-9_a-z]*-[.0-9_a-z-]+$/u.test(element)) {
    throw new Error(
      'Invalid micro-app manifest: element must be a valid custom-element name.',
    );
  }

  return {
    manifestVersion: 1,
    id: expectString(manifest.id, 'id'),
    version: expectString(manifest.version, 'version'),
    element,
    // Optional, so manifests written before this field stay valid.
    ...(manifest.builtWith === undefined
      ? {}
      : { builtWith: expectStringArray(manifest.builtWith, 'builtWith') }),
    shellContract: {
      name: SHELL_CONTRACT_NAME,
      version: SHELL_CONTRACT_VERSION,
    },
    assets: {
      javascript: expectString(assets.javascript, 'assets.javascript'),
      styles: expectStringArray(assets.styles, 'assets.styles'),
    },
    capabilities: {
      consumes: expectStringArray(
        capabilities.consumes,
        'capabilities.consumes',
      ),
      requests: expectStringArray(
        capabilities.requests,
        'capabilities.requests',
      ),
    },
  };
}
