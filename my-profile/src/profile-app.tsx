import type { ShellContextV1 } from '@micro-frontend-lit/micro-app-contract';

interface ProfileAppProps {
  shellContext: ShellContextV1;
}

export function ProfileApp({ shellContext }: ProfileAppProps) {
  const user = shellContext.identity.user;

  if (shellContext.auth.status !== 'authenticated' || !user) {
    return (
      <section className="profile-card" aria-labelledby="profile-title">
        <h1 id="profile-title">My profile</h1>
        <p>Please sign in to view your profile.</p>
      </section>
    );
  }

  return (
    <section className="profile-card" aria-labelledby="profile-title">
      <h1 id="profile-title">My profile</h1>
      <dl className="profile-details">
        <div className="profile-field">
          <dt>Name</dt>
          <dd>{user.name}</dd>
        </div>
        <div className="profile-field">
          <dt>Email</dt>
          <dd>{user.email}</dd>
        </div>
      </dl>
    </section>
  );
}
