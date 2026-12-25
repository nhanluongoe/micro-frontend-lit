import {
  MICRO_APP_APP_DATA_CAPABILITY,
  SHELL_CONTRACT_VERSION,
  type ShellContextV1,
  type ShellUserV1,
} from '@micro-frontend-lit/micro-app-contract';
import type { LoadedMicroApp } from '@micro-frontend-lit/micro-app-loader';

import type { MicroAppRoute } from '../micro-app-router';
import { createTextElement, getRequiredElement } from './dom-util';
import { formatBuiltWith, getFrameworkKey, getHost } from './format-util';
import { createFrameworkIcon } from './framework-icon';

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
    <div id="shell-layout" class="shell-layout" data-view="architecture">
      <header class="shell-bar">
        <p class="shell-title">Commerce platform</p>
        <div class="shell-controls">
          <span id="cart-count" class="shell-fact">Cart: 0 items</span>
          <label class="switch">
            <input id="signed-in" type="checkbox" role="switch" checked>
            Signed in
          </label>
          <label class="switch">
            <input id="architecture-view" type="checkbox" role="switch" checked>
            Architecture view
          </label>
        </div>
      </header>

      <div class="workbench">
        <div class="stage">
          <div class="shell-report">
            <p id="shell-status" class="shell-status" role="status">
              Resolving route…
            </p>
            <p id="loaded-count" class="shell-fact">0 micro-apps loaded</p>
          </div>
          <nav aria-label="Main navigation">
            <ol id="route-map" class="route-map"></ol>
          </nav>
          <main id="micro-app-host" class="micro-app-host"></main>
        </div>

        <aside id="shell-inspector" class="inspector" aria-label="Architecture">
          <p class="inspector-intro">
            Everything blue is the shell. The coloured frame holds a separate
            app, built on its own and served from its own address.
          </p>

          <section aria-labelledby="trace-title">
            <h2 id="trace-title">How it got here</h2>
            <p class="inspector-note" data-part="summary"></p>
            <ol class="steps" data-part="steps"></ol>
            <p class="steps-key">
              <span data-worker="shell">Done by the shell</span>
              <span data-worker="app">Waiting for the app's server</span>
            </p>
          </section>

          <section aria-labelledby="messages-title">
            <h2 id="messages-title">Messages</h2>
            <p class="inspector-note">
              Apps never call each other. They send events to the shell, and it
              answers by setting properties.
            </p>
            <ol class="messages" data-part="messages"></ol>
          </section>

          <section aria-labelledby="boundary-title" data-part="boundary">
            <h2 id="boundary-title">What this app gets</h2>
            <dl class="inputs" data-part="inputs"></dl>
            <h3>What it may ask for</h3>
            <ul class="permissions" data-part="permissions"></ul>
          </section>
        </aside>
      </div>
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
  const { manifest, manifestUrl, element } = loadedMicroApp;
  const section = document.createElement('section');
  section.className = 'micro-app-card';
  section.dataset.microAppId = manifest.id;
  section.dataset.framework = getFrameworkKey(manifest);

  const metadata = document.createElement('p');
  metadata.className = 'micro-app-metadata';
  metadata.append(
    createFrameworkIcon(manifest) ?? '',
    createTextElement('strong', `${manifest.id} v${manifest.version}`),
    createTextElement('span', formatBuiltWith(manifest)),
    createTextElement('span', getHost(manifestUrl)),
  );

  // Build the card while detached so the shell can connect the complete subtree at once.
  const body = document.createElement('div');
  body.className = 'micro-app-body';
  body.append(element);
  section.append(metadata, body);
  return section;
}

export function createLoadingCard(route: MicroAppRoute): HTMLElement {
  const section = document.createElement('section');
  section.className = 'micro-app-card micro-app-card--loading';
  // The status line already announces this.
  section.setAttribute('aria-hidden', 'true');
  section.append(
    createTextElement(
      'p',
      `Fetching ${route.appId} from ${getHost(route.manifestUrl)}…`,
    ),
  );
  return section;
}

export function createRouteNotFoundCard(message: string): HTMLElement {
  const section = document.createElement('section');
  section.className = 'route-message';
  section.append(
    createTextElement('h1', 'Page not found'),
    createTextElement('p', message),
  );
  return section;
}

export function createLoadErrorCard(
  route: MicroAppRoute,
  error: unknown,
): HTMLElement {
  const section = document.createElement('section');
  section.className = 'micro-app-card micro-app-card--error';

  const title = createTextElement(
    'h1',
    `Unable to load ${route.appId} from ${route.manifestUrl}`,
    'load-error',
  );
  title.setAttribute('role', 'alert');

  // A failed load is not cached, so opening the same route again retries it.
  const retry = createTextElement('a', 'Try again', 'load-retry');
  retry.href = window.location.href;
  retry.dataset.shellRoute = route.path;

  section.append(
    title,
    createTextElement(
      'p',
      error instanceof Error ? error.message : String(error),
    ),
    createTextElement(
      'p',
      'The rest of the shop still works, because each app loads on its own.',
    ),
    retry,
  );
  return section;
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
