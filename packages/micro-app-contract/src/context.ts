export const SHELL_CONTRACT_NAME = 'commerce-shell' as const;
export const SHELL_CONTRACT_VERSION = 1 as const;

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
  permissions: readonly string[];
}

export interface ShellMicroAppElementV1 extends HTMLElement {
  shellContext: ShellContextV1;
}
