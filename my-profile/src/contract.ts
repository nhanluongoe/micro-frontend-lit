export interface ProfileUser {
  id: string;
  name: string;
  email: string;
}

export interface ProfileContext {
  user: ProfileUser | null;
  auth: {
    status: 'authenticated' | 'anonymous';
  };
  permissions: string[];
}

export interface ProfileUpdateRequestedDetail {
  userId: string;
  changes: {
    name: string;
  };
}

export type ProfileUpdateState =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'error'; error: string };

export const PROFILE_UPDATE_REQUESTED = 'profile-update-requested' as const;
