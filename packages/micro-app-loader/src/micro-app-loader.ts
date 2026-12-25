import {
  parseMicroAppManifest,
  type MicroAppManifestV1,
  type ShellMicroAppElementV1,
} from '@micro-frontend-lit/micro-app-contract';

type Fetcher = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

type ModuleImporter = (url: string) => Promise<unknown>;

export interface LoadedMicroApp<TAppData = unknown> {
  manifest: MicroAppManifestV1;
  manifestUrl: string;
  assets: {
    javascript: string;
    styles: string[];
  };
  element: ShellMicroAppElementV1<TAppData>;
}

export type MicroAppLoadStage =
  | 'fetch-manifest'
  | 'check-manifest'
  | 'import-module';

export interface LoadMicroAppOptions {
  fetcher?: Fetcher;
  importModule?: ModuleImporter;
  /** Called as each stage begins. A failed load stops in the last stage reported. */
  onStage?: (stage: MicroAppLoadStage) => void;
  registry?: CustomElementRegistry;
  timeoutMs?: number;
  validateManifest?: (manifest: MicroAppManifestV1) => void;
}

const importRemoteModule: ModuleImporter = (url) =>
  import(/* @vite-ignore */ url);

export function resolveMicroAppAsset(
  assetPath: string,
  manifestUrl: string,
): string {
  const assetUrl = new URL(assetPath, manifestUrl);

  // Reject non-network protocols before an asset reaches dynamic import or the DOM.
  if (assetUrl.protocol !== 'http:' && assetUrl.protocol !== 'https:') {
    throw new Error(
      `Unsupported micro-app asset protocol: ${assetUrl.protocol}`,
    );
  }

  return assetUrl.href;
}

async function waitForCustomElement(
  registry: CustomElementRegistry,
  elementName: string,
  timeoutMs: number,
) {
  if (registry.get(elementName)) {
    return;
  }

  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    await Promise.race([
      registry.whenDefined(elementName),
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => {
          reject(
            new Error(
              `Micro-app did not register <${elementName}> within ${timeoutMs}ms.`,
            ),
          );
        }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function loadMicroApp(
  requestedManifestUrl: string,
  options: LoadMicroAppOptions = {},
): Promise<LoadedMicroApp> {
  const fetcher = options.fetcher ?? globalThis.fetch.bind(globalThis);
  const importModule = options.importModule ?? importRemoteModule;
  const registry = options.registry ?? globalThis.customElements;
  const timeoutMs = options.timeoutMs ?? 5_000;

  options.onStage?.('fetch-manifest');
  const response = await fetcher(requestedManifestUrl, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(
      `Unable to fetch micro-app manifest: ${response.status} ${response.statusText}.`,
    );
  }

  const manifestSource: unknown = await response.json();
  options.onStage?.('check-manifest');
  const manifest = parseMicroAppManifest(manifestSource);
  options.validateManifest?.(manifest);

  // Use the final response URL so relative assets survive redirects and nested paths.
  const manifestUrl = response.url || requestedManifestUrl;
  const assets = {
    javascript: resolveMicroAppAsset(
      manifest.assets.javascript,
      manifestUrl,
    ),
    styles: manifest.assets.styles.map((asset) =>
      resolveMicroAppAsset(asset, manifestUrl),
    ),
  };

  options.onStage?.('import-module');
  // The remote module must register the manifest element with customElements.define().
  await importModule(assets.javascript);
  // Wait for registration so creation returns the upgraded custom-element class.
  await waitForCustomElement(registry, manifest.element, timeoutMs);

  return {
    manifest,
    manifestUrl,
    assets,
    // Create only after registration so the shell receives the upgraded instance.
    element: document.createElement(
      manifest.element,
    ) as ShellMicroAppElementV1,
  };
}
