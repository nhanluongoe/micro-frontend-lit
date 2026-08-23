import { FormEvent, useEffect, useState } from 'react';

import type { ProfileContext } from './contract';

interface ProfileAppProps {
  context: ProfileContext;
  onUpdateRequested: (name: string) => void;
}

export function ProfileApp({ context, onUpdateRequested }: ProfileAppProps) {
  const [name, setName] = useState(context.user?.name ?? '');

  useEffect(() => {
    setName(context.user?.name ?? '');
  }, [context.user?.id, context.user?.name]);

  if (context.auth.status !== 'authenticated' || !context.user) {
    return (
      <section className="profile-card" aria-labelledby="profile-title">
        <h1 id="profile-title">My profile</h1>
        <p>Please sign in to view your profile.</p>
      </section>
    );
  }

  const canUpdate = context.permissions.includes('profile:update');
  const normalizedName = name.trim();
  const hasChanged = normalizedName !== context.user.name;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (canUpdate && normalizedName && hasChanged) {
      onUpdateRequested(normalizedName);
    }
  }

  return (
    <section className="profile-card" aria-labelledby="profile-title">
      <h1 id="profile-title">My profile</h1>

      <form onSubmit={handleSubmit}>
        <label htmlFor="profile-name">Name</label>
        <input
          id="profile-name"
          name="name"
          value={name}
          disabled={!canUpdate}
          onChange={(event) => setName(event.target.value)}
        />

        <label htmlFor="profile-email">Email</label>
        <input
          id="profile-email"
          name="email"
          type="email"
          value={context.user.email}
          readOnly
        />

        <button
          type="submit"
          disabled={!canUpdate || !normalizedName || !hasChanged}
        >
          Save name
        </button>

        {!canUpdate && (
          <p className="notice">You do not have permission to edit this profile.</p>
        )}
      </form>
    </section>
  );
}
