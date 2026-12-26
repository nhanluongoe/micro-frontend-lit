import type { LoadedMicroApp } from '@micro-frontend-lit/micro-app-loader';

import type { MicroAppRoute } from './micro-app-router';
import { createTextElement } from './util/dom-util';
import { formatBuiltWith, getFrameworkKey, getHost } from './util/format-util';
import { createFrameworkIcon } from './util/framework-icon';

/** The shell's own page. Micro-apps are shown inside #micro-app-host. */
export function createPageMarkup(): string {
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
            <p id="shell-status" class="shell-status" role="status"></p>
            <p id="loaded-count" class="shell-fact">0 micro-apps loaded</p>
          </div>
          <nav aria-label="Main navigation">
            <ol id="route-map" class="route-map"></ol>
          </nav>
          <main id="micro-app-host" class="micro-app-host"></main>
        </div>
        <aside id="shell-inspector" class="inspector" aria-label="Architecture"></aside>
      </div>
    </div>
  `;
}

/** The frame around a micro-app, which says what is inside. */
export function createMicroAppCard({
  manifest,
  entryUrl,
  element,
}: LoadedMicroApp): HTMLElement {
  const section = document.createElement('section');
  section.className = 'micro-app-card';
  section.dataset.framework = getFrameworkKey(manifest);

  const metadata = document.createElement('p');
  metadata.className = 'micro-app-metadata';
  metadata.append(
    createFrameworkIcon(manifest) ?? '',
    createTextElement('strong', `${manifest.id} v${manifest.version}`),
    createTextElement('span', formatBuiltWith(manifest)),
    createTextElement('span', getHost(entryUrl)),
  );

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

export function createNotFoundCard(message: string): HTMLElement {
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
