import type { CartSnapshotV1 } from '@micro-frontend-lit/micro-app-contract/commerce';

import {
  decodePathSegment,
  getPathSegments,
  isRouteParameter,
  isValidRoutePath,
  normalizeRoutePath,
} from './util/router-util';

export interface MicroAppRouteContext {
  params: Readonly<Record<string, string>>;
  url: URL;
}

export interface MicroAppDataContext extends MicroAppRouteContext {
  cart: CartSnapshotV1;
}

export interface MicroAppRoute {
  appId: string;
  path: string;
  manifestUrl: string;
  /** Makes the route a navigation link with this text. */
  navigationLabel?: string;
  /** Names a route that has no link. Defaults to the appId. */
  mapLabel?: string;
  /** Draws the route as a step from browsing to ordering, in the order given. */
  inPurchaseFlow?: boolean;
  /** Runs when the app is mounted, and again when the cart changes while it is shown. */
  createAppData?: (context: MicroAppDataContext) => unknown;
}

export interface MatchedMicroAppRoute extends MicroAppRouteContext {
  route: MicroAppRoute;
}

export function validateMicroAppRoutes(
  routes: readonly MicroAppRoute[],
): void {
  const registeredPaths = new Set<string>();
  const registeredShapes = new Set<string>();
  const manifestUrlsByAppId = new Map<string, string>();

  for (const route of routes) {
    if (!route.appId.trim()) {
      throw new Error('Invalid micro-app route: appId must not be empty.');
    }

    if (!route.manifestUrl.trim()) {
      throw new Error(
        `Invalid micro-app route for ${route.appId}: manifestUrl must not be empty.`,
      );
    }

    if (!isValidRoutePath(route.path)) {
      throw new Error(
        `Invalid micro-app route for ${route.appId}: path must be an absolute pathname.`,
      );
    }

    const normalizedPath = normalizeRoutePath(route.path);

    if (registeredPaths.has(normalizedPath)) {
      throw new Error(`Duplicate micro-app route: ${normalizedPath}.`);
    }

    registeredPaths.add(normalizedPath);

    const existingManifestUrl = manifestUrlsByAppId.get(route.appId);

    if (existingManifestUrl && existingManifestUrl !== route.manifestUrl) {
      throw new Error(
        `Conflicting manifest URLs for micro-app ${route.appId}.`,
      );
    }

    manifestUrlsByAppId.set(route.appId, route.manifestUrl);

    // Collapse parameter names into one route shape so equivalent patterns cannot coexist.
    const parameterNames = new Set<string>();
    const routeShape: string[] = [];

    for (const segment of getPathSegments(normalizedPath)) {
      if (!segment.startsWith(':')) {
        const decodedSegment = decodePathSegment(segment);

        if (decodedSegment === undefined) {
          throw new Error(
            `Invalid encoded path segment in micro-app route: ${route.path}.`,
          );
        }

        routeShape.push(decodedSegment);
        continue;
      }

      if (!isRouteParameter(segment)) {
        throw new Error(
          `Invalid route parameter in ${route.path}: ${segment}.`,
        );
      }

      const parameterName = segment.slice(1);

      if (parameterNames.has(parameterName)) {
        throw new Error(
          `Duplicate route parameter in ${route.path}: ${parameterName}.`,
        );
      }

      parameterNames.add(parameterName);
      routeShape.push(':');
    }

    const normalizedShape = `/${routeShape.join('/')}`;

    if (registeredShapes.has(normalizedShape)) {
      throw new Error(`Ambiguous micro-app route: ${route.path}.`);
    }

    registeredShapes.add(normalizedShape);
  }
}

export function matchMicroAppRoute(
  routes: readonly MicroAppRoute[],
  url: URL,
): MatchedMicroAppRoute | undefined {
  const pathSegments = getPathSegments(url.pathname);
  let bestMatch:
    | { match: MatchedMicroAppRoute; staticSegmentCount: number }
    | undefined;

  for (const route of routes) {
    const routeSegments = getPathSegments(route.path);

    if (routeSegments.length !== pathSegments.length) {
      continue;
    }

    // A null prototype prevents parameter names from colliding with Object properties.
    const params: Record<string, string> = Object.create(null);
    let matches = true;
    let staticSegmentCount = 0;

    for (const [index, routeSegment] of routeSegments.entries()) {
      const pathSegment = decodePathSegment(pathSegments[index]);

      if (pathSegment === undefined) {
        matches = false;
        break;
      }

      if (routeSegment.startsWith(':')) {
        params[routeSegment.slice(1)] = pathSegment;
      } else if (decodePathSegment(routeSegment) !== pathSegment) {
        matches = false;
        break;
      } else {
        staticSegmentCount += 1;
      }
    }

    // Prefer static segments so /products/featured wins over /products/:productId.
    if (
      matches &&
      (!bestMatch || staticSegmentCount > bestMatch.staticSegmentCount)
    ) {
      bestMatch = {
        match: {
          route,
          params: Object.freeze(params),
          url,
        },
        staticSegmentCount,
      };
    }
  }

  return bestMatch?.match;
}
