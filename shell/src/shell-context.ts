import {
  ANONYMOUS_SHELL_CONTEXT,
  type ShellContextV1,
} from '@micro-frontend-lit/micro-app-contract';

/** There is no real sign-in here, only a switch between this user and nobody. */
const SIGNED_IN_CONTEXT: ShellContextV1 = {
  identity: {
    user: { id: 'user-123', name: 'Jane Doe', email: 'jane@example.com' },
  },
  auth: { status: 'authenticated' },
};

export function createShellContext(isSignedIn: boolean): ShellContextV1 {
  return isSignedIn ? SIGNED_IN_CONTEXT : ANONYMOUS_SHELL_CONTEXT;
}
