/**
 * Changes when shells and micro-apps stop understanding each other. A manifest
 * states it, so the shell finds out before it runs any of the app's code.
 */
export const SHELL_CONTRACT_VERSION = 1 as const;

/** How a micro-app describes itself, in micro-app-manifest.json. */
export interface MicroAppManifestV1 {
  contractVersion: typeof SHELL_CONTRACT_VERSION;
  id: string;
  version: string;
  /** The custom element that the module registers. */
  element: string;
  /** The module to import, relative to the manifest. */
  entry: string;
  /** The events the app may send. The shell refuses any others. */
  requests: string[];
  /** The libraries behind the app. The shell only displays this. */
  builtWith: string[];
}

/** Checks a manifest, which comes from another server, and keeps known fields. */
export function parseMicroAppManifest(value: unknown): MicroAppManifestV1 {
  const manifest = (value ?? {}) as Record<string, unknown>;

  if (manifest.contractVersion !== SHELL_CONTRACT_VERSION) {
    throw new Error(
      `Unsupported micro-app manifest: contractVersion must be ${SHELL_CONTRACT_VERSION}.`,
    );
  }

  const element = expectString(manifest.element, 'element');

  if (!/^[a-z][.0-9_a-z]*-[.0-9_a-z-]+$/u.test(element)) {
    throw new Error(
      'Invalid micro-app manifest: element must be a valid custom-element name.',
    );
  }

  return {
    contractVersion: SHELL_CONTRACT_VERSION,
    id: expectString(manifest.id, 'id'),
    version: expectString(manifest.version, 'version'),
    element,
    entry: expectString(manifest.entry, 'entry'),
    requests: expectStrings(manifest.requests, 'requests'),
    builtWith: expectStrings(manifest.builtWith, 'builtWith'),
  };
}

function expectString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(
      `Invalid micro-app manifest: ${field} must be a non-empty string.`,
    );
  }

  return value;
}

function expectStrings(value: unknown, field: string): string[] {
  if (!Array.isArray(value)) {
    throw new Error(`Invalid micro-app manifest: ${field} must be an array.`);
  }

  return value.map((item, index) => expectString(item, `${field}[${index}]`));
}
