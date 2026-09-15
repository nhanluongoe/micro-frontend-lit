import type { MicroAppRoute } from '../micro-app-router';

export function createOptionalRoute(
  manifestUrl: string | undefined,
  route: Omit<MicroAppRoute, 'manifestUrl'>,
): MicroAppRoute | undefined {
  const normalizedManifestUrl = manifestUrl?.trim();

  return normalizedManifestUrl
    ? { ...route, manifestUrl: normalizedManifestUrl }
    : undefined;
}
