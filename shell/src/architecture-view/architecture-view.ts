import './architecture-view.css';

import type {
  LoadedMicroApp,
  MicroAppLoadStage,
} from '@micro-frontend-lit/micro-app-loader';

import type { MicroAppRoute } from '../micro-app-router';
import type { RequestHandler } from '../request-handlers';
import { getElement } from '../util/dom-util';
import { formatLoadedCount } from '../util/format-util';
import { ActivationTrace } from './activation-trace';
import { RouteMap } from './route-map';
import { ShellInspector, type Activation } from './shell-inspector';

/**
 * Explains the shell while it works. The shell reports each step by calling a
 * method here, and never asks anything back, so you can read the shell without
 * reading this folder.
 */
export class ArchitectureView {
  private readonly routeMap: RouteMap;
  private readonly inspector: ShellInspector;
  private readonly loadedCount: HTMLElement;

  private readonly loadedIds = new Set<string>();
  /** The loads in progress. They go on if the user leaves. */
  private readonly loads = new Map<string, ActivationTrace>();
  private activation: Activation = { pathname: '', trace: new ActivationTrace() };

  constructor(
    root: HTMLElement,
    routes: readonly MicroAppRoute[],
    requestHandlers: Readonly<Record<string, RequestHandler>>,
  ) {
    this.routeMap = new RouteMap(getElement(root, '#route-map'), routes);
    this.inspector = new ShellInspector(
      getElement(root, '#shell-inspector'),
      requestHandlers,
    );
    this.loadedCount = getElement(root, '#loaded-count');

    const layout = getElement(root, '#shell-layout');
    const toggle = getElement<HTMLInputElement>(root, '#architecture-view');
    toggle.addEventListener('change', () => {
      layout.dataset.view = toggle.checked ? 'architecture' : 'shop';
    });
  }

  urlChanged(pathname: string): void {
    this.activation = { pathname, trace: new ActivationTrace() };
    this.activation.trace.begin('match-route');
  }

  routeMatched(route: MicroAppRoute | undefined): void {
    const { activation } = this;
    activation.route = route;
    activation.trace.end();
    this.routeMap.setActiveRoute(route);

    if (!route) {
      activation.trace.fail();
    } else if (!this.loadedIds.has(route.appId)) {
      // The app may already be loading from an earlier visit. Follow that load.
      activation.trace = this.loads.get(route.appId) ?? activation.trace;
      this.loads.set(route.appId, activation.trace);
      this.routeMap.setAppState(route.appId, 'loading');
    }

    this.inspector.showActivation(activation);
  }

  loadStageStarted(appId: string, stage: MicroAppLoadStage): void {
    this.loads.get(appId)?.begin(stage);
    this.inspector.showActivation(this.activation);
  }

  loaded({ manifest }: LoadedMicroApp): void {
    this.loads.get(manifest.id)?.end();
    this.loads.delete(manifest.id);
    this.loadedIds.add(manifest.id);
    this.loadedCount.textContent = formatLoadedCount(this.loadedIds.size);
    this.routeMap.setAppLoaded(manifest);
  }

  loadFailed(appId: string): void {
    this.loads.get(appId)?.fail();
    this.loads.delete(appId);
    this.routeMap.setAppState(appId, 'failed');
    this.inspector.showActivation(this.activation);
  }

  mountStarted(): void {
    this.activation.trace.begin('mount-element');
  }

  mounted(app: LoadedMicroApp): void {
    this.activation.app = app;
    this.activation.trace.end();
    this.inspector.showActivation(this.activation);
  }

  dataSupplied(app: LoadedMicroApp): void {
    this.inspector.showSuppliedData(app);
  }

  /** Call the result with the reason for a refusal, or with nothing. */
  requestReceived(
    appId: string,
    type: string,
    detail: unknown,
  ): (refusal?: string) => void {
    return this.inspector.showRequest(appId, type, detail);
  }
}
