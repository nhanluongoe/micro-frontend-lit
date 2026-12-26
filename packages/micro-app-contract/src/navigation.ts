import { createRequestEvent } from './request-event.ts';

export const MICRO_APP_NAVIGATION_REQUESTED =
  'micro-app-navigation-requested' as const;

export interface MicroAppNavigationRequestedDetailV1 {
  /** A path inside the shell, such as "/products/headphones-001". */
  to: string;
}

/** For micro-apps: asks the shell to go to another page. */
export function createMicroAppNavigationRequestEvent(
  to: string,
): CustomEvent<MicroAppNavigationRequestedDetailV1> {
  return createRequestEvent(MICRO_APP_NAVIGATION_REQUESTED, { to });
}

/** For the shell: checks a request before acting on it. */
export function parseMicroAppNavigationRequestedDetail(
  value: unknown,
): MicroAppNavigationRequestedDetailV1 {
  const { to } = (value ?? {}) as Record<string, unknown>;

  // One leading slash only: "//example.com" would leave the shell.
  if (
    typeof to !== 'string' ||
    !/^\/(?!\/)[^\\\u0000-\u001F\u007F]*$/u.test(to)
  ) {
    throw new Error(
      'Invalid navigation request: to must be a shell-relative path.',
    );
  }

  return { to };
}
