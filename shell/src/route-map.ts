import type { MicroAppManifestV1 } from '@micro-frontend-lit/micro-app-contract';

import type { MicroAppRoute } from './micro-app-router';
import { createTextElement } from './util/dom-util';
import { formatBuiltWith, getFrameworkKey } from './util/format-util';
import { createFrameworkIcon } from './util/framework-icon';

type MicroAppState = 'idle' | 'loading' | 'loaded' | 'failed';

interface RouteSlot {
  route: MicroAppRoute;
  item: HTMLLIElement;
  label: HTMLElement;
  builtWith: HTMLElement;
  state: HTMLElement;
}

const stateLabels: Readonly<Record<MicroAppState, string>> = {
  idle: 'Not loaded',
  loading: 'Loading…',
  loaded: 'In memory',
  failed: 'Failed to load',
};

/**
 * The shell's navigation, drawn as one slot per route. A slot is empty until its
 * micro-app is first loaded, because only the manifest says what is in it.
 */
export class RouteMap {
  private readonly slots: readonly RouteSlot[];
  private readonly appStates = new Map<string, MicroAppState>();
  private activeRoute?: MicroAppRoute;

  constructor(
    private readonly list: HTMLElement,
    routes: readonly MicroAppRoute[],
  ) {
    this.slots = routes.map(createRouteSlot);
    this.slots.forEach((slot) => this.renderState(slot));
    list.replaceChildren(...this.slots.map(({ item }) => item));
  }

  setActiveRoute(route?: MicroAppRoute): void {
    this.activeRoute = route;

    for (const slot of this.slots) {
      const isActive = slot.route === route;
      slot.item.classList.toggle('slot--active', isActive);

      if (isActive) {
        slot.label.setAttribute('aria-current', 'page');
        // On narrow screens the list scrolls sideways.
        this.list.scrollLeft =
          slot.item.offsetLeft - this.list.clientWidth / 2 + slot.item.offsetWidth / 2;
      } else {
        slot.label.removeAttribute('aria-current');
      }

      this.renderState(slot);
    }
  }

  setAppState(appId: string, state: 'loading' | 'failed'): void {
    this.updateAppState(appId, state);
  }

  setAppLoaded(appId: string, manifest: MicroAppManifestV1): void {
    for (const { route, item, builtWith } of this.slots) {
      if (route.appId === appId) {
        item.dataset.framework = getFrameworkKey(manifest);
        builtWith.textContent = formatBuiltWith(manifest);
        item.append(createFrameworkIcon(manifest) ?? '');
      }
    }

    this.updateAppState(appId, 'loaded');
  }

  private updateAppState(appId: string, state: MicroAppState): void {
    this.appStates.set(appId, state);

    for (const slot of this.slots) {
      if (slot.route.appId === appId) {
        this.renderState(slot);
      }
    }
  }

  private renderState({ route, item, state }: RouteSlot): void {
    const appState = this.appStates.get(route.appId) ?? 'idle';
    item.dataset.state = appState;
    state.textContent =
      appState === 'loaded' && route === this.activeRoute
        ? 'Mounted'
        : stateLabels[appState];
  }
}

function createRouteSlot(route: MicroAppRoute): RouteSlot {
  const item = document.createElement('li');
  item.className = 'slot';
  item.classList.toggle('slot--flow', route.inPurchaseFlow === true);

  const text = route.navigationLabel ?? route.mapLabel ?? route.appId;
  let label: HTMLElement;

  if (route.navigationLabel) {
    const anchor = document.createElement('a');
    anchor.dataset.shellRoute = route.path;
    anchor.href = route.path;
    anchor.textContent = text;
    label = anchor;
    item.classList.add('slot--link');
  } else {
    // Other routes are only reached from inside a micro-app.
    label = createTextElement('span', text);
  }

  label.classList.add('slot-label');

  const builtWith = createTextElement('p', '', 'slot-built-with');
  const state = createTextElement('p', '', 'slot-state');
  item.append(
    label,
    createTextElement('p', route.path, 'slot-path'),
    builtWith,
    state,
  );

  return { route, item, label, builtWith, state };
}
