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

export interface LoadMicroAppOptions {
  fetcher?: Fetcher;
  importModule?: ModuleImporter;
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
  const response = await fetcher(requestedManifestUrl, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(
      `Unable to fetch micro-app manifest: ${response.status} ${response.statusText}.`,
    );
  }

  const manifest = parseMicroAppManifest(await response.json());
  options.validateManifest?.(manifest);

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

  await importModule(assets.javascript);
  await waitForCustomElement(registry, manifest.element, timeoutMs);

  return {
    manifest,
    manifestUrl,
    assets,
    element: document.createElement(
      manifest.element,
    ) as ShellMicroAppElementV1,
  };
}
