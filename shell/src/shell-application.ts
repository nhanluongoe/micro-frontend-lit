import {
  MICRO_APP_NAVIGATION_CAPABILITY,
  MICRO_APP_NAVIGATION_REQUESTED,
  parseMicroAppNavigationRequestedDetail,
} from '@micro-frontend-lit/micro-app-contract';
import {
  loadMicroApp,
  type LoadedMicroApp,
} from '@micro-frontend-lit/micro-app-loader';

import {
  matchMicroAppRoute,
  validateMicroAppRoutes,
  type MatchedMicroAppRoute,
  type MicroAppRoute,
} from './micro-app-router';
import {
  assertRouteCompatibility,
  createLoadErrorCard,
  createMicroAppCard,
  createRouteNotFoundMessage,
  createShellApplicationMarkup,
  createShellContext,
  formatLoadedCount,
  getShellElement,
  getShellNavigationDestination,
  renderNavigation,
  setShellStatus,
  updateActiveNavigation,
} from './util/shell-application-util';

interface ShellApplicationOptions {
  defaultPath?: string;
}

export class ShellApplication {
  // Cache resolved apps and share in-flight loads across rapid route changes.
  private readonly loadedApps = new Map<string, LoadedMicroApp>();
  private readonly pendingApps = new Map<string, Promise<LoadedMicroApp>>();

  private readonly microAppHost: HTMLElement;
  private readonly navigation: HTMLElement;
  private readonly status: HTMLElement;
  private readonly loadedCount: HTMLElement;
  private readonly signedIn: HTMLInputElement;

  private activeApp?: LoadedMicroApp;
  private activationSequence = 0;
  private started = false;

  constructor(
    private readonly root: HTMLElement,
    private readonly routes: readonly MicroAppRoute[],
    private readonly options: ShellApplicationOptions = {},
  ) {
    validateMicroAppRoutes(routes);

    this.root.innerHTML = createShellApplicationMarkup();

    this.microAppHost = getShellElement(this.root, 'micro-app-host');
    this.navigation = getShellElement(this.root, 'shell-navigation');
    this.status = getShellElement(this.root, 'shell-status');
    this.loadedCount = getShellElement(this.root, 'loaded-count');
    this.signedIn = getShellElement<HTMLInputElement>(this.root, 'signed-in');

    renderNavigation(this.navigation, this.routes);
  }

  async start(): Promise<void> {
    if (this.started) {
      return;
    }

    this.started = true;
    window.addEventListener('popstate', this.handlePopState);
    this.root.addEventListener('click', this.handleRootClick);
    this.signedIn.addEventListener('change', this.handleAuthChange);

    if (this.routes.length === 0) {
      setShellStatus(
        this.status,
        'No micro-app routes were configured.',
        true,
      );
      return;
    }

    const defaultPath = this.options.defaultPath;

    if (
      window.location.pathname === '/' &&
      defaultPath &&
      matchMicroAppRoute(
        this.routes,
        new URL(defaultPath, window.location.origin),
      )
    ) {
      window.history.replaceState(null, '', defaultPath);
    }

    await this.activateCurrentRoute();
  }

  stop(): void {
    if (!this.started) {
      return;
    }

    this.started = false;
    this.activationSequence += 1;
    window.removeEventListener('popstate', this.handlePopState);
    this.root.removeEventListener('click', this.handleRootClick);
    this.signedIn.removeEventListener('change', this.handleAuthChange);
  }

  private readonly handlePopState = () => {
    void this.activateCurrentRoute();
  };

  private readonly handleRootClick = (event: MouseEvent) => {
    const destination = getShellNavigationDestination(
      event,
      window.location.href,
    );

    if (!destination) {
      return;
    }

    event.preventDefault();
    this.navigate(
      `${destination.pathname}${destination.search}${destination.hash}`,
    );
  };

  private readonly handleAuthChange = () => {
    const shellContext = createShellContext(this.signedIn.checked);

    for (const microApp of this.loadedApps.values()) {
      microApp.element.shellContext = shellContext;
    }

    setShellStatus(
      this.status,
      this.signedIn.checked
        ? 'The shell supplied the authenticated identity to loaded micro-apps.'
        : 'The shell removed the authenticated identity from loaded micro-apps.',
    );
  };

  private navigate(to: string, requestedBy?: string): void {
    window.history.pushState(requestedBy ? { requestedBy } : null, '', to);
    void this.activateCurrentRoute(requestedBy);
  }

  private async activateCurrentRoute(requestedBy?: string): Promise<void> {
    // Each activation invalidates older async work so a stale app cannot mount.
    const activationId = ++this.activationSequence;
    const url = new URL(window.location.href);
    const match = matchMicroAppRoute(this.routes, url);

    this.activeApp = undefined;
    this.microAppHost.replaceChildren();
    updateActiveNavigation(this.navigation, match);

    if (!match) {
      this.mountRouteNotFound(url.pathname);
      return;
    }

    setShellStatus(this.status, `Loading ${match.route.appId}…`);

    try {
      const loadedMicroApp = await this.getOrLoadMicroApp(match.route);

      if (activationId !== this.activationSequence || !this.started) {
        return;
      }

      this.mountMicroApp(loadedMicroApp, match);
      setShellStatus(
        this.status,
        requestedBy
          ? `Showing ${loadedMicroApp.manifest.id} at ${url.pathname}, requested by ${requestedBy}.`
          : `Showing ${loadedMicroApp.manifest.id} at ${url.pathname}.`,
      );
    } catch (error) {
      if (activationId !== this.activationSequence || !this.started) {
        return;
      }

      this.mountLoadError(match.route, error);
    }
  }

  private async getOrLoadMicroApp(
    route: MicroAppRoute,
  ): Promise<LoadedMicroApp> {
    const loadedMicroApp = this.loadedApps.get(route.appId);

    if (loadedMicroApp) {
      assertRouteCompatibility(route, loadedMicroApp);
      return loadedMicroApp;
    }

    const pendingMicroApp = this.pendingApps.get(route.appId);

    if (pendingMicroApp) {
      const pendingResult = await pendingMicroApp;
      assertRouteCompatibility(route, pendingResult);
      return pendingResult;
    }

    const load = loadMicroApp(route.manifestUrl, {
      validateManifest: (manifest) =>
        assertRouteCompatibility(route, { manifest }),
    })
      .then((microApp) => {
        microApp.element.addEventListener(
          MICRO_APP_NAVIGATION_REQUESTED,
          (event) => this.handleNavigationRequested(microApp, event),
        );
        this.loadedApps.set(route.appId, microApp);
        this.loadedCount.textContent = formatLoadedCount(this.loadedApps.size);
        return microApp;
      })
      .finally(() => {
        // Clear in-flight state after success or failure so later attempts can retry.
        this.pendingApps.delete(route.appId);
      });

    this.pendingApps.set(route.appId, load);
    return load;
  }

  private mountMicroApp(
    loadedMicroApp: LoadedMicroApp,
    match: MatchedMicroAppRoute,
  ): void {
    const element = loadedMicroApp.element;
    // Supply shell and route data before connection so the first render has complete inputs.
    element.shellContext = createShellContext(this.signedIn.checked);
    element.appData = match.route.createAppData?.({
      params: match.params,
      url: match.url,
    });

    // Connecting the card triggers the micro-app's connectedCallback and Lit rendering.
    this.microAppHost.append(createMicroAppCard(loadedMicroApp));
    this.activeApp = loadedMicroApp;
  }

  private mountRouteNotFound(pathname: string): void {
    const message = createRouteNotFoundMessage(pathname);
    this.microAppHost.append(message);
    setShellStatus(this.status, message.textContent ?? '', true);
  }

  private mountLoadError(route: MicroAppRoute, error: unknown): void {
    this.microAppHost.append(createLoadErrorCard(route, error));
    setShellStatus(
      this.status,
      `Unable to activate ${route.appId}.`,
      true,
    );
  }

  private handleNavigationRequested(
    loadedMicroApp: LoadedMicroApp,
    event: Event,
  ): void {
    // Only the active app with a declared capability may change shell history.
    if (loadedMicroApp !== this.activeApp) {
      event.preventDefault();
      setShellStatus(
        this.status,
        `${loadedMicroApp.manifest.id} cannot navigate while inactive.`,
        true,
      );
      return;
    }

    if (
      !loadedMicroApp.manifest.capabilities.requests.includes(
        MICRO_APP_NAVIGATION_CAPABILITY,
      )
    ) {
      event.preventDefault();
      setShellStatus(
        this.status,
        `${loadedMicroApp.manifest.id} is not allowed to request navigation.`,
        true,
      );
      return;
    }

    try {
      const detail = parseMicroAppNavigationRequestedDetail(
        event instanceof CustomEvent ? event.detail : undefined,
      );
      this.navigate(detail.to, loadedMicroApp.manifest.id);
    } catch (error) {
      event.preventDefault();
      setShellStatus(
        this.status,
        error instanceof Error ? error.message : String(error),
        true,
      );
    }
  }

}
