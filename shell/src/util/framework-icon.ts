import type { MicroAppManifestV1 } from '@micro-frontend-lit/micro-app-contract';

import { getFrameworkKey, type KnownFramework } from './format-util';

/*
 * The frameworks' own logo shapes, in one colour so they follow the text around
 * them. They are decorative, because the framework's name is always beside them.
 */
const icons: Readonly<Record<KnownFramework, string>> = {
  react: `
    <svg viewBox="-11.5 -10.5 23 21">
      <circle r="2.05" fill="currentColor" />
      <g fill="none" stroke="currentColor" stroke-width="1.1">
        <ellipse rx="11" ry="4.2" />
        <ellipse rx="11" ry="4.2" transform="rotate(60)" />
        <ellipse rx="11" ry="4.2" transform="rotate(120)" />
      </g>
    </svg>`,
  vue: `
    <svg viewBox="0 0 262 227" fill="currentColor">
      <path opacity="0.55" d="M161.1 0l-30.2 52.35L100.65 0H0l130.9 226.7L261.75 0z" />
      <path d="M161.1 0l-30.2 52.35L100.65 0h-48.3l78.55 136L209.4 0z" />
    </svg>`,
  angular: `
    <svg viewBox="0 0 223 236" fill="currentColor">
      <path d="m222.077 39.192-8.019 125.923L137.387 0l84.69 39.192Zm-53.105 162.825-57.933 33.056-57.934-33.056 11.783-28.556h92.301l11.783 28.556ZM111.039 62.675l30.357 73.803H80.681l30.358-73.803ZM7.937 165.115 0 39.192 84.69 0 7.937 165.115Z" />
    </svg>`,
};

/** Returns undefined when the manifest names no framework that has an icon. */
export function createFrameworkIcon(
  manifest: MicroAppManifestV1,
): Element | undefined {
  const key = getFrameworkKey(manifest);

  if (key === 'other') {
    return undefined;
  }

  // Only the fixed markup above is parsed. Nothing from the manifest is.
  const template = document.createElement('template');
  template.innerHTML = icons[key].trim();
  const icon = template.content.firstElementChild ?? undefined;
  icon?.classList.add('framework-icon');
  icon?.setAttribute('aria-hidden', 'true');
  return icon;
}
