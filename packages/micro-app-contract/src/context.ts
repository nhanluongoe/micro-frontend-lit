export const SHELL_CONTRACT_NAME = 'commerce-shell' as const;
export const SHELL_CONTRACT_VERSION = 1 as const;
export const MICRO_APP_APP_DATA_CAPABILITY = 'appData' as const;

export interface ShellUserV1 {
  id: string;
  name: string;
  email: string;
}

export interface ShellContextV1 {
  contractVersion: typeof SHELL_CONTRACT_VERSION;
  identity: {
    user: ShellUserV1 | null;
  };
  auth: {
    status: 'authenticated' | 'anonymous';
  };
}

/** What a micro-app assumes until the shell says otherwise. */
export const ANONYMOUS_SHELL_CONTEXT: ShellContextV1 = {
  contractVersion: SHELL_CONTRACT_VERSION,
  identity: { user: null },
  auth: { status: 'anonymous' },
};

export interface ShellMicroAppElementV1<TAppData = unknown> extends HTMLElement {
  shellContext: ShellContextV1;
  appData?: TAppData;
}
