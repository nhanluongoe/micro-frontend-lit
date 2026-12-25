import {
  MICRO_APP_APP_DATA_CAPABILITY,
  SHELL_CONTRACT_VERSION,
  type ShellContextV1,
  type ShellUserV1,
} from '@micro-frontend-lit/micro-app-contract';
import type { LoadedMicroApp } from '@micro-frontend-lit/micro-app-loader';

import type {
  MatchedMicroAppRoute,
  MicroAppRoute,
} from '../micro-app-router';
import { getRequiredElement } from './dom-util';

const initialUser: ShellUserV1 = {
  id: 'user-123',
  name: 'Jane Doe',
  email: 'jane@example.com',
};

export function getShellElement<T extends HTMLElement = HTMLElement>(
  root: HTMLElement,
  id: string,
): T {
  return getRequiredElement<T>(
    root,
    `#${id}`,
    `Unable to find shell element #${id}.`,
  );
}

export function createShellApplicationMarkup(): string {
  return `
    <div class="shell-layout">
      <header class="shell-header">
        <div>
          <p class="eyebrow">Plain TypeScript shell</p>
          <h1>Commerce platform</h1>
        </div>
        <div class="shell-badges">
          <span id="cart-count" class="version-badge">Cart: 0 items</span>
          <span id="loaded-count" class="version-badge">0 micro-apps loaded</span>
        </div>
      </header>

      <nav id="shell-navigation" class="shell-navigation" aria-label="Main navigation"></nav>

      <section class="shell-controls" aria-labelledby="shell-controls-title">
        <h2 id="shell-controls-title">Shell context</h2>
        <label>
          <input id="signed-in" type="checkbox" checked>
          Authenticated user
        </label>
      </section>

      <p id="shell-status" class="shell-status" role="status">
        Resolving route…
      </p>
      <main id="micro-app-host" class="micro-app-host"></main>
    </div>
  `;
}

export function getShellNavigationDestination(
  event: MouseEvent,
  currentUrl: string,
): URL | undefined {
  // Preserve native behavior for modified and non-primary link clicks.
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return undefined;
  }

  const target = event.target;
  const anchor = target instanceof Element
    ? target.closest<HTMLAnchorElement>('a[data-shell-route]')
    : null;

  if (!anchor || anchor.target === '_blank') {
    return undefined;
  }

  const destination = new URL(anchor.href, currentUrl);
  // Leave external destinations to the browser instead of routing them through the shell.
  return destination.origin === new URL(currentUrl).origin
    ? destination
    : undefined;
}

export function renderNavigation(
  navigation: HTMLElement,
  routes: readonly MicroAppRoute[],
): void {
  const fragment = document.createDocumentFragment();

  for (const route of routes) {
    if (!route.navigationLabel) {
      continue;
    }

    const anchor = document.createElement('a');
    anchor.dataset.shellRoute = route.path;
    anchor.href = route.path;
    anchor.textContent = route.navigationLabel;
    fragment.append(anchor);
  }

  navigation.replaceChildren(fragment);
}

export function assertRouteCompatibility(
  route: MicroAppRoute,
  microApp: Pick<LoadedMicroApp, 'manifest'>,
): void {
  if (microApp.manifest.id !== route.appId) {
    throw new Error(
      `Unexpected micro-app manifest: expected ${route.appId}, received ${microApp.manifest.id}.`,
    );
  }

  // Route data crosses the app boundary only when the manifest opts into appData.
  if (
    route.createAppData &&
    !microApp.manifest.capabilities.consumes.includes(
      MICRO_APP_APP_DATA_CAPABILITY,
    )
  ) {
    throw new Error(
      `${microApp.manifest.id} does not declare the appData capability.`,
    );
  }
}

export function createMicroAppCard(
  loadedMicroApp: LoadedMicroApp,
): HTMLElement {
  const section = document.createElement('section');
  section.className = 'micro-app-card';
  section.dataset.microAppId = loadedMicroApp.manifest.id;

  const metadata = document.createElement('p');
  metadata.className = 'micro-app-metadata';
  metadata.textContent = `${loadedMicroApp.manifest.id} v${loadedMicroApp.manifest.version}`;

  // Build the card while detached so the shell can connect the complete subtree at once.
  section.append(metadata, loadedMicroApp.element);
  return section;
}

export function createRouteNotFoundMessage(pathname: string): HTMLElement {
  const message = document.createElement('p');
  message.className = 'route-message';
  message.textContent = `No micro-app is registered for ${pathname}.`;
  return message;
}

export function createLoadErrorCard(
  route: MicroAppRoute,
  error: unknown,
): HTMLElement {
  const section = document.createElement('section');
  section.className = 'micro-app-card micro-app-card--error';

  const title = document.createElement('p');
  title.className = 'load-error';
  title.setAttribute('role', 'alert');
  title.textContent = `Unable to load ${route.appId} from ${route.manifestUrl}`;

  const detail = document.createElement('p');
  detail.textContent = error instanceof Error ? error.message : String(error);

  section.append(title, detail);
  return section;
}

export function updateActiveNavigation(
  navigation: HTMLElement,
  match?: MatchedMicroAppRoute,
): void {
  for (const anchor of navigation.querySelectorAll<HTMLAnchorElement>(
    'a[data-shell-route]',
  )) {
    if (anchor.dataset.shellRoute === match?.route.path) {
      anchor.setAttribute('aria-current', 'page');
    } else {
      anchor.removeAttribute('aria-current');
    }
  }
}

export function formatLoadedCount(loadedCount: number): string {
  return `${loadedCount} micro-app${loadedCount === 1 ? '' : 's'} loaded`;
}

export function formatCartCount(itemCount: number): string {
  return `Cart: ${itemCount} item${itemCount === 1 ? '' : 's'}`;
}

export function createShellContext(authenticated: boolean): ShellContextV1 {
  return {
    contractVersion: SHELL_CONTRACT_VERSION,
    identity: {
      user: authenticated ? { ...initialUser } : null,
    },
    auth: {
      status: authenticated ? 'authenticated' : 'anonymous',
    },
    permissions: [],
  };
}

export function setShellStatus(
  status: HTMLElement,
  message: string,
  isError = false,
): void {
  status.textContent = message;
  status.classList.toggle('shell-status--error', isError);
}
