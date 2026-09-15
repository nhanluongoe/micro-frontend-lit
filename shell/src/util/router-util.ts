const routeParameterPattern = /^:[A-Za-z][A-Za-z0-9_]*$/u;
const controlCharacterPattern = /[\u0000-\u001F\u007F]/u;

export function isValidRoutePath(path: string): boolean {
  return path.startsWith('/') &&
    !path.includes('?') &&
    !path.includes('#') &&
    !path.includes('\\') &&
    !path.includes('//') &&
    !controlCharacterPattern.test(path);
}

export function normalizeRoutePath(path: string): string {
  return path === '/' ? path : path.replace(/\/$/u, '');
}

export function getPathSegments(path: string): string[] {
  if (path === '/') {
    return [];
  }

  return normalizeRoutePath(path).slice(1).split('/');
}

export function decodePathSegment(segment: string): string | undefined {
  try {
    return decodeURIComponent(segment);
  } catch {
    return undefined;
  }
}

export function isRouteParameter(segment: string): boolean {
  return routeParameterPattern.test(segment);
}
