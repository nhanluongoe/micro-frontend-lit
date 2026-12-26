/** The user, as the shell describes them to micro-apps. */
export interface ShellUserV1 {
  id: string;
  name: string;
  email: string;
}

/** What the shell tells every micro-app. */
export interface ShellContextV1 {
  identity: {
    /** Null when signed out. */
    user: ShellUserV1 | null;
  };
  auth: {
    status: 'authenticated' | 'anonymous';
  };
}

/** What a micro-app assumes until the shell says otherwise. */
export const ANONYMOUS_SHELL_CONTEXT: ShellContextV1 = {
  identity: { user: null },
  auth: { status: 'anonymous' },
};

/** The custom element a micro-app registers. The shell sets both properties. */
export interface ShellMicroAppElementV1<TAppData = unknown> extends HTMLElement {
  shellContext: ShellContextV1;
  /** Data for the current route, if the route has any. */
  appData?: TAppData;
}
