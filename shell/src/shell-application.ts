import {
  MICRO_APP_NAVIGATION_CAPABILITY,
  MICRO_APP_NAVIGATION_REQUESTED,
  SHELL_CONTRACT_VERSION,
  parseMicroAppNavigationRequestedDetail,
  type ShellContextV1,
  type ShellUserV1,
} from '@micro-frontend-lit/micro-app-contract';

import {
  loadMicroApp,
  type LoadedMicroApp,
} from '@micro-frontend-lit/micro-app-loader';

const initialUser: ShellUserV1 = {
  id: 'user-123',
  name: 'Jane Doe',
  email: 'jane@example.com',
};

export class ShellApplication {
  private readonly loadedApps: LoadedMicroApp[] = [];

  private readonly microAppHost: HTMLElement;
  private readonly status: HTMLElement;
  private readonly loadedCount: HTMLElement;
  private readonly signedIn: HTMLInputElement;

  constructor(
    private readonly root: HTMLElement,
    private readonly manifestUrls: readonly string[],
  ) {
    this.root.innerHTML = `
      <div class="shell-layout">
        <header class="shell-header">
          <div>
            <p class="eyebrow">Plain TypeScript shell</p>
            <h1>Commerce platform</h1>
          </div>
          <span id="loaded-count" class="version-badge">0 micro-apps loaded</span>
        </header>

        <section class="shell-controls" aria-labelledby="shell-controls-title">
          <h2 id="shell-controls-title">Shell context</h2>
          <label>
            <input id="signed-in" type="checkbox" checked />
            Authenticated user
          </label>
        </section>

        <p id="shell-status" class="shell-status" role="status">
          Loading micro-apps…
        </p>
        <main id="micro-app-host" class="micro-app-host"></main>
      </div>
    `;

    this.microAppHost = this.getRequiredElement('micro-app-host');
    this.status = this.getRequiredElement('shell-status');
    this.loadedCount = this.getRequiredElement('loaded-count');
    this.signedIn = this.getRequiredElement<HTMLInputElement>('signed-in');

    this.signedIn.addEventListener('change', () => this.handleAuthChange());
  }

  async start() {
    if (this.manifestUrls.length === 0) {
      this.setStatus('No micro-app manifests were configured.', true);
      return;
    }

    const results = await Promise.allSettled(
      this.manifestUrls.map((manifestUrl) => loadMicroApp(manifestUrl)),
    );

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        this.mountMicroApp(result.value);
      } else {
        this.mountLoadError(this.manifestUrls[index], result.reason);
      }
    });

    const failedCount = results.length - this.loadedApps.length;
    this.loadedCount.textContent = `${this.loadedApps.length} micro-app${
      this.loadedApps.length === 1 ? '' : 's'
    } loaded`;
    this.setStatus(
      failedCount === 0
        ? 'All configured micro-apps loaded successfully.'
        : `${failedCount} micro-app${failedCount === 1 ? '' : 's'} failed to load.`,
      failedCount > 0,
    );
  }

  private mountMicroApp(loadedMicroApp: LoadedMicroApp) {
    const element = loadedMicroApp.element;
    element.shellContext = this.createShellContext();
    element.addEventListener(MICRO_APP_NAVIGATION_REQUESTED, (event) =>
      this.handleNavigationRequested(loadedMicroApp, event),
    );
    this.loadedApps.push(loadedMicroApp);

    const section = document.createElement('section');
    section.className = 'micro-app-card';
    section.dataset.microAppId = loadedMicroApp.manifest.id;

    const metadata = document.createElement('p');
    metadata.className = 'micro-app-metadata';
    metadata.textContent = `${loadedMicroApp.manifest.id} v${loadedMicroApp.manifest.version}`;

    section.append(metadata, element);
    this.microAppHost.append(section);
  }

  private mountLoadError(manifestUrl: string, error: unknown) {
    const section = document.createElement('section');
    section.className = 'micro-app-card micro-app-card--error';

    const title = document.createElement('p');
    title.className = 'load-error';
    title.setAttribute('role', 'alert');
    title.textContent = `Unable to load micro-app from ${manifestUrl}`;

    const detail = document.createElement('p');
    detail.textContent = error instanceof Error ? error.message : String(error);

    section.append(title, detail);
    this.microAppHost.append(section);
  }

  private handleAuthChange() {
    const shellContext = this.createShellContext();

    for (const microApp of this.loadedApps) {
      microApp.element.shellContext = shellContext;
    }

    this.setStatus(
      this.signedIn.checked
        ? 'The shell supplied the authenticated identity to all micro-apps.'
        : 'The shell removed the authenticated identity from all micro-apps.',
    );
  }

  private handleNavigationRequested(
    loadedMicroApp: LoadedMicroApp,
    event: Event,
  ) {
    if (
      !loadedMicroApp.manifest.capabilities.requests.includes(
        MICRO_APP_NAVIGATION_CAPABILITY,
      )
    ) {
      event.preventDefault();
      this.setStatus(
        `${loadedMicroApp.manifest.id} is not allowed to request navigation.`,
        true,
      );
      return;
    }

    try {
      const detail = parseMicroAppNavigationRequestedDetail(
        event instanceof CustomEvent ? event.detail : undefined,
      );

      window.history.pushState(
        { requestedBy: loadedMicroApp.manifest.id },
        '',
        detail.to,
      );
      this.setStatus(
        `The shell navigated to ${detail.to} at the request of ${loadedMicroApp.manifest.id}.`,
      );
    } catch (error) {
      event.preventDefault();
      this.setStatus(
        error instanceof Error ? error.message : String(error),
        true,
      );
    }
  }

  private createShellContext(): ShellContextV1 {
    const authenticated = this.signedIn.checked;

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

  private setStatus(message: string, isError = false) {
    this.status.textContent = message;
    this.status.classList.toggle('shell-status--error', isError);
  }

  private getRequiredElement<T extends HTMLElement = HTMLElement>(id: string) {
    const element = this.root.querySelector<T>(`#${id}`);

    if (!element) {
      throw new Error(`Unable to find shell element #${id}.`);
    }

    return element;
  }
}
