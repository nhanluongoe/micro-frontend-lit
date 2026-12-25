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
        <p className="profile-note">Please sign in to view your profile.</p>
      </section>
    );
  }

  return (
    <section className="profile-card" aria-labelledby="profile-title">
      <header className="profile-header">
        <span className="profile-initials" aria-hidden="true">
          {getInitials(user.name)}
        </span>
        <h1 id="profile-title">My profile</h1>
      </header>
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
      <p className="profile-note">
        The shell supplies these details. This app shows them and keeps no copy.
      </p>
    </section>
  );
}

function getInitials(name: string): string {
  return name
    .split(/\s+/u)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}
