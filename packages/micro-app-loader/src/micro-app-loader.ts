import {
  parseMicroAppManifest,
  type MicroAppManifestV1,
  type ShellMicroAppElementV1,
} from '@micro-frontend-lit/micro-app-contract';

/** Where to find a micro-app, and who it should turn out to be. */
export interface MicroAppSource {
  appId: string;
  manifestUrl: string;
}

export interface LoadedMicroApp {
  manifest: MicroAppManifestV1;
  /** The address its code came from. */
  entryUrl: string;
  element: ShellMicroAppElementV1;
}

export type MicroAppLoadStage =
  | 'fetch-manifest'
  | 'check-manifest'
  | 'import-module';

export interface LoadMicroAppOptions {
  /** Called as each stage begins. A failed load stops in the last one. */
  onStage?: (stage: MicroAppLoadStage) => void;
  /** Tests replace this, because they have no server to import from. */
  importModule?: (url: string) => Promise<unknown>;
}

/** Turns the address of a manifest into an element that is ready to attach. */
export async function loadMicroApp(
  { appId, manifestUrl }: MicroAppSource,
  {
    onStage,
    importModule = (url) => import(/* @vite-ignore */ url),
  }: LoadMicroAppOptions = {},
): Promise<LoadedMicroApp> {
  onStage?.('fetch-manifest');
  const response = await fetch(manifestUrl, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error(
      `Unable to fetch micro-app manifest: ${response.status} ${response.statusText}.`,
    );
  }

  const source: unknown = await response.json();

  // Both checks come before any of the micro-app's code runs.
  onStage?.('check-manifest');
  const manifest = parseMicroAppManifest(source);

  if (manifest.id !== appId) {
    throw new Error(
      `Unexpected micro-app manifest: expected ${appId}, received ${manifest.id}.`,
    );
  }

  // The module registers its custom element as it runs.
  onStage?.('import-module');
  const entryUrl = new URL(manifest.entry, response.url).href;
  await importModule(entryUrl);

  if (!customElements.get(manifest.element)) {
    throw new Error(`${appId} did not register <${manifest.element}>.`);
  }

  return {
    manifest,
    entryUrl,
    element: document.createElement(manifest.element) as ShellMicroAppElementV1,
  };
}
