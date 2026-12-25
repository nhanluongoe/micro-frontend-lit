import {
  MICRO_APP_NAVIGATION_CAPABILITY,
  MICRO_APP_NAVIGATION_REQUESTED,
  parseMicroAppNavigationRequestedDetail,
} from '@micro-frontend-lit/micro-app-contract';
import {
  CART_CLEAR_CAPABILITY,
  CART_CLEAR_REQUESTED,
  CART_ITEM_ADD_CAPABILITY,
  CART_ITEM_ADD_REQUESTED,
  CART_ITEM_UPDATE_CAPABILITY,
  CART_ITEM_UPDATE_REQUESTED,
  parseCartClearRequestedDetail,
  parseCartItemAddRequestedDetail,
  parseCartItemUpdateRequestedDetail,
} from '@micro-frontend-lit/micro-app-contract/commerce';
import {
  loadMicroApp,
  type LoadedMicroApp,
} from '@micro-frontend-lit/micro-app-loader';

import { CartStore } from './cart-store';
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
  formatCartCount,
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

interface MicroAppRequestHandler {
  capability: string;
  /** Completes "cannot … while inactive" and "is not allowed to …". */
  action: string;
  /** Throws to reject the request. */
  handle: (detail: unknown, requestedBy: string) => void;
}

export class ShellApplication {
  // Cache resolved apps and share in-flight loads across rapid route changes.
  private readonly loadedApps = new Map<string, LoadedMicroApp>();
  private readonly pendingApps = new Map<string, Promise<LoadedMicroApp>>();

  private readonly microAppHost: HTMLElement;
  private readonly navigation: HTMLElement;
  private readonly status: HTMLElement;
  private readonly loadedCount: HTMLElement;
  private readonly cartCount: HTMLElement;
  private readonly signedIn: HTMLInputElement;

  private readonly cart = new CartStore();
  private readonly requestHandlers: Readonly<
    Record<string, MicroAppRequestHandler>
  > = {
    [MICRO_APP_NAVIGATION_REQUESTED]: {
      capability: MICRO_APP_NAVIGATION_CAPABILITY,
      action: 'request navigation',
      handle: (detail, requestedBy) =>
        this.navigate(
          parseMicroAppNavigationRequestedDetail(detail).to,
          requestedBy,
        ),
    },
    [CART_ITEM_ADD_REQUESTED]: {
      capability: CART_ITEM_ADD_CAPABILITY,
      action: 'add cart items',
      handle: (detail) => {
        // Micro-apps may disable their own controls, but the shell owns this rule.
        if (!this.signedIn.checked) {
          throw new Error('Sign in to add items to the cart.');
        }

        const item = parseCartItemAddRequestedDetail(detail);
        this.cart.addItem(item);
        this.handleCartChanged(
          `Added ${item.quantity} × ${item.productId} to the cart.`,
        );
      },
    },
    [CART_ITEM_UPDATE_REQUESTED]: {
      capability: CART_ITEM_UPDATE_CAPABILITY,
      action: 'update cart items',
      handle: (detail) => {
        const item = parseCartItemUpdateRequestedDetail(detail);
        this.cart.updateItem(item);
        this.handleCartChanged(
          item.quantity === 0
            ? `Removed ${item.productId} from the cart.`
            : `Changed ${item.productId} to ${item.quantity} in the cart.`,
        );
      },
    },
    [CART_CLEAR_REQUESTED]: {
      capability: CART_CLEAR_CAPABILITY,
      action: 'clear the cart',
      handle: (detail, requestedBy) => {
        parseCartClearRequestedDetail(detail);
        this.cart.clear();
        this.handleCartChanged(`The cart was cleared by ${requestedBy}.`);
      },
    },
  };

  private activeApp?: LoadedMicroApp;
  private activeMatch?: MatchedMicroAppRoute;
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
    this.cartCount = getShellElement(this.root, 'cart-count');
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
    this.activeMatch = undefined;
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
        for (const [type, handler] of Object.entries(this.requestHandlers)) {
          microApp.element.addEventListener(type, (event) =>
            this.handleMicroAppRequest(microApp, event, handler),
          );
        }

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
    element.appData = this.createAppData(match);

    // Connecting the card triggers the micro-app's connectedCallback and Lit rendering.
    this.microAppHost.append(createMicroAppCard(loadedMicroApp));
    this.activeApp = loadedMicroApp;
    this.activeMatch = match;
  }

  private createAppData(match: MatchedMicroAppRoute): unknown {
    return match.route.createAppData?.({
      params: match.params,
      url: match.url,
      cart: this.cart.createSnapshot(),
    });
  }

  private handleCartChanged(message: string): void {
    this.cartCount.textContent = formatCartCount(this.cart.itemCount);

    // Only the shown app needs the change now. Others get a new snapshot on mount.
    if (this.activeApp && this.activeMatch) {
      this.activeApp.element.appData = this.createAppData(this.activeMatch);
    }

    setShellStatus(this.status, message);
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

  private handleMicroAppRequest(
    loadedMicroApp: LoadedMicroApp,
    event: Event,
    { capability, action, handle }: MicroAppRequestHandler,
  ): void {
    const { id, capabilities } = loadedMicroApp.manifest;

    try {
      // Only the active app with a declared capability may change shell state.
      if (loadedMicroApp !== this.activeApp) {
        throw new Error(`${id} cannot ${action} while inactive.`);
      }

      if (!capabilities.requests.includes(capability)) {
        throw new Error(`${id} is not allowed to ${action}.`);
      }

      handle(event instanceof CustomEvent ? event.detail : undefined, id);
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
