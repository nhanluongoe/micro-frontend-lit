import type {
  MicroAppManifestV1,
  ShellContextV1,
} from '@micro-frontend-lit/micro-app-contract';

const MAX_VALUE_LENGTH = 240;
const knownFrameworks = ['react', 'vue', 'angular'] as const;

export type KnownFramework = (typeof knownFrameworks)[number];

export function formatLoadedCount(loadedCount: number): string {
  return `${loadedCount} micro-app${loadedCount === 1 ? '' : 's'} loaded`;
}

export function formatCartCount(itemCount: number): string {
  return `Cart: ${itemCount} item${itemCount === 1 ? '' : 's'}`;
}

export function formatDuration(milliseconds: number): string {
  return milliseconds < 1 ? '<1 ms' : `${Math.round(milliseconds)} ms`;
}

/** Writes a value on one line. It may come from a micro-app, so it can be anything. */
export function formatValue(value: unknown): string {
  let text: string | undefined;

  try {
    text = JSON.stringify(value, null, 1)?.replace(/\n\s*/gu, ' ');
  } catch {
    // Circular structures and BigInt have no JSON form.
  }

  const line = text ?? String(value);
  return line.length > MAX_VALUE_LENGTH
    ? `${line.slice(0, MAX_VALUE_LENGTH)}…`
    : line;
}

export function formatShellContext({ auth, identity }: ShellContextV1): string {
  return identity.user ? `${auth.status}, ${identity.user.name}` : auth.status;
}

export function formatBuiltWith({ builtWith }: MicroAppManifestV1): string {
  return builtWith?.join(' + ') || 'Framework not stated';
}

/** The key that styles.css maps to an owner colour. Unknown frameworks get a neutral one. */
export function getFrameworkKey({
  builtWith = [],
}: MicroAppManifestV1): KnownFramework | 'other' {
  const names = builtWith.map((name) => name.toLowerCase());
  return knownFrameworks.find((key) => names.includes(key)) ?? 'other';
}

export function getHost(url: string): string {
  // Manifest URLs may be relative to the shell.
  return new URL(url, window.location.href).host;
}
