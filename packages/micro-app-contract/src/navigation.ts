import { SHELL_CONTRACT_VERSION } from './context.ts';

export const MICRO_APP_NAVIGATION_CAPABILITY = 'navigation' as const;
export const MICRO_APP_NAVIGATION_REQUESTED =
  'micro-app-navigation-requested' as const;

export interface MicroAppNavigationRequestedDetailV1 {
  contractVersion: typeof SHELL_CONTRACT_VERSION;
  to: string;
}

export function parseMicroAppNavigationRequestedDetail(
  value: unknown,
): MicroAppNavigationRequestedDetailV1 {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Invalid navigation request: detail must be an object.');
  }

  const detail = value as Record<string, unknown>;

  if (detail.contractVersion !== SHELL_CONTRACT_VERSION) {
    throw new Error(
      `Invalid navigation request: contractVersion must be ${SHELL_CONTRACT_VERSION}.`,
    );
  }

  if (
    typeof detail.to !== 'string' ||
    !/^\/(?!\/)[^\\\u0000-\u001F\u007F]*$/u.test(detail.to)
  ) {
    throw new Error(
      'Invalid navigation request: to must be a shell-relative path.',
    );
  }

  return {
    contractVersion: SHELL_CONTRACT_VERSION,
    to: detail.to,
  };
}

export function createMicroAppNavigationRequestEvent(
  to: string,
): CustomEvent<MicroAppNavigationRequestedDetailV1> {
  const detail = parseMicroAppNavigationRequestedDetail({
    contractVersion: SHELL_CONTRACT_VERSION,
    to,
  });

  // Cross shadow DOM boundaries while allowing the shell to reject the request.
  return new CustomEvent(MICRO_APP_NAVIGATION_REQUESTED, {
    detail,
    bubbles: true,
    composed: true,
    cancelable: true,
  });
}
