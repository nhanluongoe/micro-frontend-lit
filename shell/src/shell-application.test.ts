import {
  createMicroAppNavigationRequestEvent,
  MICRO_APP_APP_DATA_CAPABILITY,
  MICRO_APP_NAVIGATION_CAPABILITY,
  MICRO_APP_NAVIGATION_REQUESTED,
  SHELL_CONTRACT_NAME,
  SHELL_CONTRACT_VERSION,
  type MicroAppManifestV1,
} from '@micro-frontend-lit/micro-app-contract';
import {
  loadMicroApp,
  type LoadedMicroApp,
} from '@micro-frontend-lit/micro-app-loader';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { MicroAppRoute } from './micro-app-router';
import { ShellApplication } from './shell-application';

vi.mock('@micro-frontend-lit/micro-app-loader', () => ({
  loadMicroApp: vi.fn(),
}));

const productListUrl = 'https://cdn.example.com/product-list/manifest.json';
const productDetailsUrl =
  'https://cdn.example.com/product-details/manifest.json';

const mockedLoadMicroApp = vi.mocked(loadMicroApp);
const applications: ShellApplication[] = [];
let loadedAppsByUrl: Map<string, LoadedMicroApp>;

function createManifest(
  id: string,
  requests: string[] = [MICRO_APP_NAVIGATION_CAPABILITY],
  consumes: string[] = ['identity', 'auth'],
): MicroAppManifestV1 {
  return {
    manifestVersion: 1,
    id,
    version: '1.2.3',
    element: id,
    shellContract: {
      name: SHELL_CONTRACT_NAME,
      version: SHELL_CONTRACT_VERSION,
    },
    assets: {
      javascript: './main.js',
      styles: ['./main.css'],
    },
    capabilities: {
      consumes,
      requests,
    },
  };
}

function createLoadedMicroApp(manifest: MicroAppManifestV1): LoadedMicroApp {
  return {
    manifest,
    manifestUrl: `https://cdn.example.com/${manifest.id}/manifest.json`,
    assets: {
      javascript: `https://cdn.example.com/${manifest.id}/main.js`,
      styles: [`https://cdn.example.com/${manifest.id}/main.css`],
    },
    element: document.createElement(manifest.element) as LoadedMicroApp['element'],
  };
}

function getRoot(): HTMLElement {
  const root = document.querySelector<HTMLElement>('#root');

  if (!root) {
    throw new Error('Test root was not created.');
  }

  return root;
}

function createApplication(
  routes: readonly MicroAppRoute[],
  defaultPath?: string,
): ShellApplication {
  const application = new ShellApplication(getRoot(), routes, { defaultPath });
  applications.push(application);
  return application;
}

function createProductRoutes(): MicroAppRoute[] {
  return [
    {
      appId: 'product-list',
      path: '/products',
      manifestUrl: productListUrl,
      navigationLabel: 'Products',
    },
    {
      appId: 'product-details',
      path: '/products/:productId',
      manifestUrl: productDetailsUrl,
      createAppData: ({ params, url }) => ({
        productId: params.productId,
        source: url.searchParams.get('source'),
      }),
    },
  ];
}

describe('ShellApplication', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="root"></div>';
    window.history.replaceState(null, '', '/');
    loadedAppsByUrl = new Map();
    vi.resetAllMocks();
    mockedLoadMicroApp.mockImplementation(async (manifestUrl, options) => {
      const loadedMicroApp = loadedAppsByUrl.get(manifestUrl);

      if (!loadedMicroApp) {
        throw new Error(`No test micro-app registered for ${manifestUrl}.`);
      }

      options?.validateManifest?.(loadedMicroApp.manifest);
      return loadedMicroApp;
    });
  });

  afterEach(() => {
    for (const application of applications.splice(0)) {
      application.stop();
    }
  });

  it('redirects to the default route and lazily mounts only its micro-app', async () => {
    const productList = createLoadedMicroApp(createManifest('product-list'));
    loadedAppsByUrl.set(productListUrl, productList);
    const root = getRoot();
    const application = createApplication(createProductRoutes(), '/products');

    await application.start();

    expect(window.location.pathname).toBe('/products');
    expect(mockedLoadMicroApp).toHaveBeenCalledOnce();
    expect(mockedLoadMicroApp).toHaveBeenCalledWith(
      productListUrl,
      expect.objectContaining({ validateManifest: expect.any(Function) }),
    );
    expect(root.querySelector('product-list')).toBe(productList.element);
    expect(root.textContent).toContain('product-list v1.2.3');
    expect(productList.element.shellContext.identity.user?.name).toBe('Jane Doe');
    expect(productList.element.appData).toBeUndefined();
    expect(
      root.querySelector<HTMLAnchorElement>('a[href="/products"]')
        ?.getAttribute('aria-current'),
    ).toBe('page');

    const authControl = root.querySelector<HTMLInputElement>('#signed-in');

    if (!authControl) {
      throw new Error('Authentication control was not created.');
    }

    authControl.checked = false;
    authControl.dispatchEvent(new Event('change'));

    expect(productList.element.shellContext.auth.status).toBe('anonymous');
    expect(productList.element.shellContext.identity.user).toBeNull();
  });

  it('routes requests, supplies appData, and reuses cached micro-apps', async () => {
    const productList = createLoadedMicroApp(createManifest('product-list'));
    const productDetails = createLoadedMicroApp(
      createManifest(
        'product-details',
        [MICRO_APP_NAVIGATION_CAPABILITY],
        ['identity', 'auth', MICRO_APP_APP_DATA_CAPABILITY],
      ),
    );
    loadedAppsByUrl.set(productListUrl, productList);
    loadedAppsByUrl.set(productDetailsUrl, productDetails);
    window.history.replaceState(null, '', '/products');
    const root = getRoot();
    const application = createApplication(createProductRoutes());
    await application.start();

    const externalNavigationAccepted = productList.element.dispatchEvent(
      new CustomEvent(MICRO_APP_NAVIGATION_REQUESTED, {
        detail: {
          contractVersion: SHELL_CONTRACT_VERSION,
          to: 'https://example.com/products/product-123',
        },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );

    expect(externalNavigationAccepted).toBe(false);
    expect(window.location.pathname).toBe('/products');

    const navigationAccepted = productList.element.dispatchEvent(
      createMicroAppNavigationRequestEvent(
        '/products/product-123?source=list#overview',
      ),
    );

    expect(navigationAccepted).toBe(true);
    expect(window.location.pathname).toBe('/products/product-123');
    expect(window.location.search).toBe('?source=list');

    await vi.waitFor(() => {
      expect(root.querySelector('product-details')).toBe(productDetails.element);
    });

    expect(productList.element.isConnected).toBe(false);
    expect(productDetails.element.appData).toEqual({
      productId: 'product-123',
      source: 'list',
    });
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'requested by product-list',
    );

    const inactiveNavigationAccepted = productList.element.dispatchEvent(
      createMicroAppNavigationRequestEvent('/products'),
    );
    expect(inactiveNavigationAccepted).toBe(false);
    expect(window.location.pathname).toBe('/products/product-123');

    window.history.replaceState(null, '', '/products');
    window.dispatchEvent(new PopStateEvent('popstate'));

    await vi.waitFor(() => {
      expect(root.querySelector('product-list')).toBe(productList.element);
    });

    expect(mockedLoadMicroApp).toHaveBeenCalledTimes(2);
  });

  it('handles shell navigation links without reloading the document', async () => {
    const productList = createLoadedMicroApp(createManifest('product-list'));
    const profile = createLoadedMicroApp(createManifest('my-profile'));
    const profileUrl = 'https://cdn.example.com/my-profile/manifest.json';
    loadedAppsByUrl.set(productListUrl, productList);
    loadedAppsByUrl.set(profileUrl, profile);
    window.history.replaceState(null, '', '/products');
    const root = getRoot();
    const application = createApplication([
      createProductRoutes()[0],
      {
        appId: 'my-profile',
        path: '/profile',
        manifestUrl: profileUrl,
        navigationLabel: 'My profile',
      },
    ]);
    await application.start();

    root.querySelector<HTMLAnchorElement>('a[href="/profile"]')?.click();

    await vi.waitFor(() => {
      expect(root.querySelector('my-profile')).toBe(profile.element);
    });

    expect(window.location.pathname).toBe('/profile');
    expect(
      root.querySelector<HTMLAnchorElement>('a[href="/profile"]')
        ?.getAttribute('aria-current'),
    ).toBe('page');
  });

  it('rejects navigation from an app without the capability', async () => {
    const productList = createLoadedMicroApp(createManifest('product-list', []));
    loadedAppsByUrl.set(productListUrl, productList);
    window.history.replaceState(null, '', '/products');
    const root = getRoot();
    const application = createApplication(createProductRoutes());
    await application.start();

    const navigationAccepted = productList.element.dispatchEvent(
      createMicroAppNavigationRequestEvent('/products/product-123'),
    );

    expect(navigationAccepted).toBe(false);
    expect(window.location.pathname).toBe('/products');
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'is not allowed to request navigation',
    );
  });

  it('rejects a manifest that does not match its shell route registration', async () => {
    loadedAppsByUrl.set(
      productListUrl,
      createLoadedMicroApp(createManifest('unexpected-app')),
    );
    window.history.replaceState(null, '', '/products');
    const root = getRoot();
    const application = createApplication(createProductRoutes());

    await application.start();

    expect(root.querySelector('.micro-app-card--error')?.textContent).toContain(
      'expected product-list, received unexpected-app',
    );
    expect(root.querySelector('#loaded-count')?.textContent).toBe(
      '0 micro-apps loaded',
    );
  });

  it('requires an appData capability before supplying route data', async () => {
    const productDetails = createLoadedMicroApp(
      createManifest('product-details'),
    );
    loadedAppsByUrl.set(productDetailsUrl, productDetails);
    window.history.replaceState(null, '', '/products/product-123');
    const root = getRoot();
    const application = createApplication(createProductRoutes());

    await application.start();

    expect(root.querySelector('.micro-app-card--error')?.textContent).toContain(
      'does not declare the appData capability',
    );
    expect(productDetails.element.isConnected).toBe(false);
  });

  it('reports unmatched routes without loading a micro-app', async () => {
    window.history.replaceState(null, '', '/not-registered');
    const root = getRoot();
    const application = createApplication(createProductRoutes());

    await application.start();

    expect(mockedLoadMicroApp).not.toHaveBeenCalled();
    expect(root.querySelector('.route-message')?.textContent).toContain(
      '/not-registered',
    );
  });

  it('reports when no routes are configured', async () => {
    const root = getRoot();
    const application = createApplication([]);

    await application.start();

    expect(mockedLoadMicroApp).not.toHaveBeenCalled();
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'No micro-app routes were configured.',
    );
  });
});
