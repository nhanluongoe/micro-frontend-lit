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

import { ActivationTrace } from './activation-trace';
import { CartStore } from './cart-store';
import {
  matchMicroAppRoute,
  validateMicroAppRoutes,
  type MatchedMicroAppRoute,
  type MicroAppRoute,
} from './micro-app-router';
import { RouteMap } from './route-map';
import { ShellInspector } from './shell-inspector';
import {
  formatCartCount,
  formatLoadedCount,
  formatShellContext,
  formatValue,
} from './util/format-util';
import {
  assertRouteCompatibility,
  createLoadErrorCard,
  createLoadingCard,
  createMicroAppCard,
  createRouteNotFoundCard,
  createShellApplicationMarkup,
  createShellContext,
  getShellElement,
  getShellNavigationDestination,
  setShellStatus,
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

interface PendingLoad {
  trace: ActivationTrace;
  result: Promise<LoadedMicroApp>;
}

export class ShellApplication {
  // Cache resolved apps and share in-flight loads across rapid route changes.
  private readonly loadedApps = new Map<string, LoadedMicroApp>();
  private readonly pendingApps = new Map<string, PendingLoad>();

  private readonly layout: HTMLElement;
  private readonly microAppHost: HTMLElement;
  private readonly status: HTMLElement;
  private readonly loadedCount: HTMLElement;
  private readonly cartCount: HTMLElement;
  private readonly signedIn: HTMLInputElement;
  private readonly architectureView: HTMLInputElement;
  private readonly routeMap: RouteMap;
  private readonly inspector: ShellInspector;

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

    this.layout = getShellElement(this.root, 'shell-layout');
    this.microAppHost = getShellElement(this.root, 'micro-app-host');
    this.status = getShellElement(this.root, 'shell-status');
    this.loadedCount = getShellElement(this.root, 'loaded-count');
    this.cartCount = getShellElement(this.root, 'cart-count');
    this.signedIn = getShellElement<HTMLInputElement>(this.root, 'signed-in');

    this.architectureView = getShellElement<HTMLInputElement>(
      this.root,
      'architecture-view',
    );
    this.routeMap = new RouteMap(
      getShellElement(this.root, 'route-map'),
      this.routes,
    );
    this.inspector = new ShellInspector(
      getShellElement(this.root, 'shell-inspector'),
      Object.values(this.requestHandlers),
    );
  }

  async start(): Promise<void> {
    if (this.started) {
      return;
    }

    this.started = true;
    window.addEventListener('popstate', this.handlePopState);
    this.root.addEventListener('click', this.handleRootClick);
    this.signedIn.addEventListener('change', this.handleAuthChange);
    this.architectureView.addEventListener('change', this.handleViewChange);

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
    this.architectureView.removeEventListener('change', this.handleViewChange);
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

  private readonly handleViewChange = () => {
    this.layout.dataset.view = this.architectureView.checked
      ? 'architecture'
      : 'shop';
  };

  private readonly handleAuthChange = () => {
    const shellContext = createShellContext(this.signedIn.checked);

    for (const microApp of this.loadedApps.values()) {
      microApp.element.shellContext = shellContext;
    }

    if (this.loadedApps.size > 0) {
      this.inspector.logDelivery(
        [...this.loadedApps.keys()],
        'shellContext',
        formatShellContext(shellContext),
      );
    }

    if (this.activeApp) {
      this.showBoundary(this.activeApp);
    }

    setShellStatus(
      this.status,
      this.signedIn.checked
        ? 'The shell supplied the authenticated identity to loaded micro-apps.'
        : 'The shell removed the authenticated identity from loaded micro-apps.',
    );
  };

  private navigate(to: string, requestedBy?: string): void {
    const state = requestedBy ? { requestedBy } : null;

    // As with ordinary links, opening the current URL again adds no history entry.
    if (new URL(to, window.location.href).href === window.location.href) {
      window.history.replaceState(state, '', to);
    } else {
      window.history.pushState(state, '', to);
    }

    void this.activateCurrentRoute(requestedBy);
  }

  private async activateCurrentRoute(requestedBy?: string): Promise<void> {
    // Each activation invalidates older async work so a stale app cannot mount.
    const activationId = ++this.activationSequence;
    const url = new URL(window.location.href);
    const { pathname } = url;
    const newTrace = new ActivationTrace();
    newTrace.begin('match-route');
    const match = matchMicroAppRoute(this.routes, url);
    newTrace.end();

    this.activeApp = undefined;
    this.activeMatch = undefined;
    this.microAppHost.replaceChildren();
    this.routeMap.setActiveRoute(match?.route);

    if (!match) {
      newTrace.fail();
      this.inspector.showActivation({ pathname, trace: newTrace });
      this.mountRouteNotFound(pathname);
      return;
    }

    const { route } = match;
    const reused = this.loadedApps.has(route.appId);
    // A load that is already under way has its own trace. Follow that one.
    const trace = this.pendingApps.get(route.appId)?.trace ?? newTrace;

    if (!reused) {
      this.microAppHost.append(createLoadingCard(route));
      this.inspector.showActivation({ pathname, trace, route });
    }

    setShellStatus(this.status, `Loading ${route.appId}…`);

    try {
      const loadedMicroApp = await this.getOrLoadMicroApp(route, trace);

      if (activationId !== this.activationSequence || !this.started) {
        return;
      }

      trace.begin('mount-element');
      this.mountMicroApp(loadedMicroApp, match);
      trace.end();
      this.inspector.showActivation({
        pathname,
        trace,
        route,
        app: loadedMicroApp,
        reused,
      });
      setShellStatus(
        this.status,
        requestedBy
          ? `Showing ${loadedMicroApp.manifest.id} at ${pathname}, requested by ${requestedBy}.`
          : `Showing ${loadedMicroApp.manifest.id} at ${pathname}.`,
      );
    } catch (error) {
      if (activationId !== this.activationSequence || !this.started) {
        return;
      }

      trace.fail();
      this.inspector.showActivation({ pathname, trace, route });
      this.mountLoadError(route, error);
    }
  }

  private async getOrLoadMicroApp(
    route: MicroAppRoute,
    trace: ActivationTrace,
  ): Promise<LoadedMicroApp> {
    const loadedMicroApp = this.loadedApps.get(route.appId);

    if (loadedMicroApp) {
      assertRouteCompatibility(route, loadedMicroApp);
      return loadedMicroApp;
    }

    const pendingMicroApp = this.pendingApps.get(route.appId);

    if (pendingMicroApp) {
      const pendingResult = await pendingMicroApp.result;
      assertRouteCompatibility(route, pendingResult);
      return pendingResult;
    }

    this.routeMap.setAppState(route.appId, 'loading');

    const load = loadMicroApp(route.manifestUrl, {
      onStage: (stage) => {
        trace.begin(stage);
        this.inspector.refreshTrace(trace);
      },
      validateManifest: (manifest) =>
        assertRouteCompatibility(route, { manifest }),
    })
      .then((microApp) => {
        trace.end();

        for (const [type, handler] of Object.entries(this.requestHandlers)) {
          microApp.element.addEventListener(type, (event) =>
            this.handleMicroAppRequest(microApp, event, handler),
          );
        }

        this.loadedApps.set(route.appId, microApp);
        this.routeMap.setAppLoaded(route.appId, microApp.manifest);
        this.loadedCount.textContent = formatLoadedCount(this.loadedApps.size);
        return microApp;
      })
      .catch((error: unknown) => {
        this.routeMap.setAppState(route.appId, 'failed');
        throw error;
      })
      .finally(() => {
        // Clear in-flight state after success or failure so later attempts can retry.
        this.pendingApps.delete(route.appId);
      });

    this.pendingApps.set(route.appId, { trace, result: load });
    return load;
  }

  private mountMicroApp(
    loadedMicroApp: LoadedMicroApp,
    match: MatchedMicroAppRoute,
  ): void {
    const element = loadedMicroApp.element;
    // Supply shell and route data before connection so the first render has complete inputs.
    element.shellContext = createShellContext(this.signedIn.checked);
    this.inspector.logDelivery(
      [loadedMicroApp.manifest.id],
      'shellContext',
      formatShellContext(element.shellContext),
    );
    this.supplyAppData(loadedMicroApp, match);

    // Connecting the card triggers the micro-app's connectedCallback and Lit rendering.
    this.microAppHost.replaceChildren(createMicroAppCard(loadedMicroApp));
    this.activeApp = loadedMicroApp;
    this.activeMatch = match;
    this.showBoundary(loadedMicroApp);
  }

  private supplyAppData(
    { element, manifest }: LoadedMicroApp,
    match: MatchedMicroAppRoute,
  ): void {
    element.appData = this.createAppData(match);

    if (element.appData !== undefined) {
      this.inspector.logDelivery(
        [manifest.id],
        'appData',
        formatValue(element.appData),
      );
    }
  }

  private showBoundary({ element, manifest }: LoadedMicroApp): void {
    this.inspector.showBoundary(
      manifest,
      element.shellContext,
      element.appData,
    );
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
      this.supplyAppData(this.activeApp, this.activeMatch);
      this.showBoundary(this.activeApp);
    }

    setShellStatus(this.status, message);
  }

  private mountRouteNotFound(pathname: string): void {
    const message = `No micro-app is registered for ${pathname}.`;
    this.microAppHost.append(createRouteNotFoundCard(message));
    setShellStatus(this.status, message, true);
  }

  private mountLoadError(route: MicroAppRoute, error: unknown): void {
    this.microAppHost.replaceChildren(createLoadErrorCard(route, error));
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
    const detail = event instanceof CustomEvent ? event.detail : undefined;
    // Record it first, so it appears before anything the shell sends in answer.
    const recordAnswer = this.inspector.logRequest(id, event.type, detail);

    try {
      // Only the active app with a declared capability may change shell state.
      if (loadedMicroApp !== this.activeApp) {
        throw new Error(`${id} cannot ${action} while inactive.`);
      }

      if (!capabilities.requests.includes(capability)) {
        throw new Error(`${id} is not allowed to ${action}.`);
      }

      handle(detail, id);
      recordAnswer();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      event.preventDefault();
      recordAnswer(message);
      setShellStatus(this.status, message, true);
    }
  }
}
