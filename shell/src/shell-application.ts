import {
  loadMicroApp,
  type LoadedMicroApp,
} from '@micro-frontend-lit/micro-app-loader';

import { ArchitectureView } from './architecture-view/architecture-view';
import { CartStore } from './cart-store';
import {
  matchMicroAppRoute,
  type MatchedMicroAppRoute,
  type MicroAppRoute,
} from './micro-app-router';
import {
  createLoadErrorCard,
  createLoadingCard,
  createMicroAppCard,
  createNotFoundCard,
  createPageMarkup,
} from './page';
import { createRequestHandlers } from './request-handlers';
import { createShellContext } from './shell-context';
import { getElement } from './util/dom-util';
import { formatCartCount } from './util/format-util';

/**
 * The shell. It owns the URL, the sign-in state and the cart, and shows one
 * micro-app at a time.
 *
 * It talks to micro-apps in two ways only. Data goes in as properties, in
 * supplyData(). Requests come back as events, in handleRequest().
 */
export class ShellApplication {
  private readonly host: HTMLElement;
  private readonly status: HTMLElement;
  private readonly cartCount: HTMLElement;
  private readonly signedIn: HTMLInputElement;

  private readonly cart = new CartStore();
  private readonly requestHandlers = createRequestHandlers({
    cart: this.cart,
    isSignedIn: () => this.signedIn.checked,
    navigate: (to, requestedBy) => this.navigate(to, requestedBy),
    cartChanged: (message) => this.handleCartChange(message),
  });

  /** Draws the navigation, and explains what happens here. It decides nothing. */
  private readonly view: ArchitectureView;

  /** One element per micro-app, kept so that a return visit loads nothing. */
  private readonly apps = new Map<string, Promise<LoadedMicroApp>>();
  private active?: { app: LoadedMicroApp; match: MatchedMicroAppRoute };
  private latestVisit = 0;

  private readonly listeners = new AbortController();

  constructor(
    private readonly root: HTMLElement,
    private readonly routes: readonly MicroAppRoute[],
    private readonly homePath = '/',
  ) {
    root.innerHTML = createPageMarkup();
    this.host = getElement(root, '#micro-app-host');
    this.status = getElement(root, '#shell-status');
    this.cartCount = getElement(root, '#cart-count');
    this.signedIn = getElement<HTMLInputElement>(root, '#signed-in');
    this.view = new ArchitectureView(root, routes, this.requestHandlers);
  }

  start(): Promise<void> {
    const { signal } = this.listeners;
    window.addEventListener('popstate', () => void this.showCurrentRoute(), {
      signal,
    });
    this.root.addEventListener('click', (event) => this.handleClick(event), {
      signal,
    });
    this.signedIn.addEventListener('change', () => this.handleSignInChange(), {
      signal,
    });

    if (window.location.pathname === '/') {
      window.history.replaceState(null, '', this.homePath);
    }

    return this.showCurrentRoute();
  }

  stop(): void {
    this.listeners.abort();
  }

  // ---- Showing a micro-app ----

  private async showCurrentRoute(requestedBy?: string): Promise<void> {
    const visit = ++this.latestVisit;
    const url = new URL(window.location.href);

    this.view.urlChanged(url.pathname);
    const match = matchMicroAppRoute(this.routes, url);
    this.view.routeMatched(match?.route);
    this.active = undefined;

    if (!match) {
      const message =
        this.routes.length === 0
          ? 'No micro-app routes were configured.'
          : `No micro-app is registered for ${url.pathname}.`;
      this.host.replaceChildren(createNotFoundCard(message));
      this.setStatus(message, true);
      return;
    }

    const { route } = match;
    this.host.replaceChildren(createLoadingCard(route));
    this.setStatus(`Loading ${route.appId}…`);

    try {
      const app = await this.getApp(route);

      // The user may have moved on while the app was loading.
      if (visit !== this.latestVisit) {
        return;
      }

      this.view.mountStarted();
      this.active = { app, match };
      // Supply the data first and attach second, so the first render has it.
      this.supplyData();
      this.host.replaceChildren(createMicroAppCard(app));
      this.view.mounted(app);
      this.setStatus(
        `Showing ${route.appId} at ${url.pathname}` +
          (requestedBy ? `, requested by ${requestedBy}.` : '.'),
      );
    } catch (error) {
      if (visit === this.latestVisit) {
        this.host.replaceChildren(createLoadErrorCard(route, error));
        this.setStatus(`Unable to show ${route.appId}.`, true);
      }
    }
  }

  private getApp(route: MicroAppRoute): Promise<LoadedMicroApp> {
    const app = this.apps.get(route.appId) ?? this.loadApp(route);
    this.apps.set(route.appId, app);
    return app;
  }

  private async loadApp(route: MicroAppRoute): Promise<LoadedMicroApp> {
    try {
      const app = await loadMicroApp(route, {
        onStage: (stage) => this.view.loadStageStarted(route.appId, stage),
      });

      for (const type of Object.keys(this.requestHandlers)) {
        app.element.addEventListener(type, (event) =>
          this.handleRequest(app, event),
        );
      }

      this.view.loaded(app);
      return app;
    } catch (error) {
      // Forget the failure, so that the next visit tries again.
      this.apps.delete(route.appId);
      this.view.loadFailed(route.appId);
      throw error;
    }
  }

  // ---- Data in: the shell sets properties ----

  /**
   * Gives the shown micro-app the current state. This runs when it is mounted,
   * and again whenever that state changes. Hidden apps get it when next shown.
   */
  private supplyData(): void {
    if (!this.active) {
      return;
    }

    const { app, match } = this.active;
    app.element.shellContext = createShellContext(this.signedIn.checked);
    app.element.appData = match.route.createAppData?.({
      params: match.params,
      url: match.url,
      cart: this.cart.createSnapshot(),
    });
    this.view.dataSupplied(app);
  }

  private handleSignInChange(): void {
    this.supplyData();
    this.setStatus(
      this.signedIn.checked
        ? 'The shell told the micro-app who is signed in.'
        : 'The shell told the micro-app that nobody is signed in.',
    );
  }

  private handleCartChange(message: string): void {
    this.cartCount.textContent = formatCartCount(this.cart.itemCount);
    this.supplyData();
    this.setStatus(message);
  }

  // ---- Requests out: micro-apps send events ----

  private handleRequest(app: LoadedMicroApp, event: Event): void {
    const { id, requests } = app.manifest;
    const { action, handle } = this.requestHandlers[event.type];
    const detail: unknown = (event as CustomEvent).detail;
    const showAnswer = this.view.requestReceived(id, event.type, detail);

    try {
      if (app !== this.active?.app) {
        throw new Error(`${id} cannot ${action} while inactive.`);
      }

      if (!requests.includes(event.type)) {
        throw new Error(`${id} is not allowed to ${action}.`);
      }

      handle(detail, id);
      showAnswer();
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      // This makes dispatchEvent() return false in the micro-app.
      event.preventDefault();
      showAnswer(reason);
      this.setStatus(reason, true);
    }
  }

  // ---- The URL ----

  private handleClick(event: MouseEvent): void {
    const link = (event.target as Element).closest<HTMLAnchorElement>(
      'a[data-shell-route]',
    );
    const opensElsewhere =
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

    if (link && !opensElsewhere) {
      event.preventDefault();
      this.navigate(link.href);
    }
  }

  private navigate(to: string, requestedBy?: string): void {
    const url = new URL(to, window.location.href);

    // As with ordinary links, opening the current URL adds no history entry.
    if (url.href === window.location.href) {
      window.history.replaceState(null, '', url);
    } else {
      window.history.pushState(null, '', url);
    }

    void this.showCurrentRoute(requestedBy);
  }

  private setStatus(message: string, isError = false): void {
    this.status.textContent = message;
    this.status.classList.toggle('shell-status--error', isError);
  }
}
