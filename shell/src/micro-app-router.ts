import type { CartSnapshotV1 } from '@micro-frontend-lit/micro-app-contract/commerce';

export interface MicroAppRoute {
  appId: string;
  /** Such as "/products/:productId". */
  path: string;
  manifestUrl: string;
  label: string;
  /** Makes the label a link. Other routes are reached from inside an app. */
  inNavigation?: boolean;
  /** Draws the route as a step from browsing to ordering, in the order given. */
  inPurchaseFlow?: boolean;
  /** Picks what the micro-app receives as `appData`. */
  createAppData?: (context: MicroAppDataContext) => unknown;
}

/** What a route can build its `appData` from. */
export interface MicroAppDataContext {
  params: Readonly<Record<string, string>>;
  url: URL;
  cart: CartSnapshotV1;
}

export interface MatchedMicroAppRoute {
  route: MicroAppRoute;
  params: Readonly<Record<string, string>>;
  url: URL;
}

/** Returns the first route that matches, so list "/a/b" before "/a/:id". */
export function matchMicroAppRoute(
  routes: readonly MicroAppRoute[],
  url: URL,
): MatchedMicroAppRoute | undefined {
  for (const route of routes) {
    const params = matchPath(route.path, url.pathname);

    if (params) {
      return { route, params, url };
    }
  }

  return undefined;
}

function matchPath(
  pattern: string,
  pathname: string,
): Record<string, string> | undefined {
  const expected = getSegments(pattern);
  const actual = getSegments(pathname);

  if (expected.length !== actual.length) {
    return undefined;
  }

  const params: Record<string, string> = {};

  for (const [index, segment] of expected.entries()) {
    if (segment.startsWith(':')) {
      params[segment.slice(1)] = decodeSegment(actual[index]);
    } else if (segment !== actual[index]) {
      return undefined;
    }
  }

  return params;
}

function getSegments(path: string): string[] {
  return path.split('/').filter(Boolean);
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    // Someone typed a stray "%". Pass it on as it is.
    return segment;
  }
}
