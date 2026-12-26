import {
  createMicroAppNavigationRequestEvent,
  MICRO_APP_NAVIGATION_REQUESTED,
  SHELL_CONTRACT_VERSION,
  type MicroAppManifestV1,
} from '@micro-frontend-lit/micro-app-contract';
import {
  CART_CLEAR_REQUESTED,
  CART_ITEM_ADD_REQUESTED,
  CART_ITEM_UPDATE_REQUESTED,
  createCartClearRequestEvent,
  createCartItemAddRequestEvent,
  createCartItemUpdateRequestEvent,
} from '@micro-frontend-lit/micro-app-contract/commerce';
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
  requests: string[] = [MICRO_APP_NAVIGATION_REQUESTED],
): MicroAppManifestV1 {
  return {
    contractVersion: SHELL_CONTRACT_VERSION,
    id,
    version: '1.2.3',
    element: id,
    builtWith: ['Svelte'],
    entry: './main.js',
    requests,
  };
}

function createLoadedMicroApp(manifest: MicroAppManifestV1): LoadedMicroApp {
  return {
    manifest,
    entryUrl: `https://cdn.example.com/${manifest.id}/main.js`,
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
  homePath?: string,
): ShellApplication {
  const application = new ShellApplication(getRoot(), routes, homePath);
  applications.push(application);
  return application;
}

function createProductRoutes(): MicroAppRoute[] {
  return [
    {
      appId: 'product-list',
      path: '/products',
      manifestUrl: productListUrl,
      label: 'Products',
      inNavigation: true,
    },
    {
      appId: 'product-details',
      path: '/products/:productId',
      label: 'Product details',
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
    mockedLoadMicroApp.mockImplementation(async ({ manifestUrl }) => {
      const loadedMicroApp = loadedAppsByUrl.get(manifestUrl);

      if (!loadedMicroApp) {
        throw new Error(`No test micro-app registered for ${manifestUrl}.`);
      }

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
      expect.objectContaining({
        appId: 'product-list',
        manifestUrl: productListUrl,
      }),
      expect.anything(),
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
      createManifest('product-details'),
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
        label: 'My profile',
        inNavigation: true,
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

  it('ignores a load that finishes after the user has left, and keeps it', async () => {
    const productList = createLoadedMicroApp(createManifest('product-list'));
    const productDetails = createLoadedMicroApp(
      createManifest('product-details'),
    );
    let finishLoading = () => {};
    mockedLoadMicroApp.mockImplementation(async ({ appId }) => {
      if (appId === 'product-details') {
        return productDetails;
      }

      await new Promise<void>((resolve) => {
        finishLoading = resolve;
      });
      return productList;
    });
    window.history.replaceState(null, '', '/products');
    const goTo = (path: string) => {
      window.history.pushState(null, '', path);
      window.dispatchEvent(new PopStateEvent('popstate'));
    };
    const firstVisit = createApplication(createProductRoutes()).start();

    goTo('/products/headphones-001');
    await vi.waitFor(() => {
      expect(productDetails.element.isConnected).toBe(true);
    });
    finishLoading();
    await firstVisit;

    expect(productList.element.isConnected).toBe(false);
    expect(productDetails.element.isConnected).toBe(true);

    goTo('/products');
    await vi.waitFor(() => {
      expect(productList.element.isConnected).toBe(true);
    });
    expect(mockedLoadMicroApp).toHaveBeenCalledTimes(2);
  });

  it('gives a hidden app the current sign-in state when it is next shown', async () => {
    const productList = createLoadedMicroApp(createManifest('product-list'));
    const productDetails = createLoadedMicroApp(
      createManifest('product-details'),
    );
    loadedAppsByUrl.set(productListUrl, productList);
    loadedAppsByUrl.set(productDetailsUrl, productDetails);
    window.history.replaceState(null, '', '/products');
    await createApplication(createProductRoutes()).start();
    productList.element.dispatchEvent(
      createMicroAppNavigationRequestEvent('/products/headphones-001'),
    );
    await vi.waitFor(() => {
      expect(productDetails.element.isConnected).toBe(true);
    });

    getRoot().querySelector<HTMLInputElement>('#signed-in')?.click();
    expect(productDetails.element.shellContext.auth.status).toBe('anonymous');

    getRoot().querySelector<HTMLAnchorElement>('a[href="/products"]')?.click();
    await vi.waitFor(() => {
      expect(productList.element.isConnected).toBe(true);
    });
    expect(productList.element.shellContext.auth.status).toBe('anonymous');
  });

  it('rejects navigation from an app whose manifest does not ask for it', async () => {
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

  describe('cart', () => {
    const cartUrl = 'https://cdn.example.com/shopping-cart/manifest.json';
    const cartRoute: MicroAppRoute = {
      appId: 'shopping-cart',
      path: '/cart',
      manifestUrl: cartUrl,
      label: 'Cart',
      inNavigation: true,
      createAppData: ({ cart }) => ({ cart }),
    };

    async function startAtProduct(requests: string[]) {
      const productDetails = createLoadedMicroApp(
        createManifest('product-details', requests),
      );
      const shoppingCart = createLoadedMicroApp(
        createManifest('shopping-cart', [CART_ITEM_UPDATE_REQUESTED]),
      );
      loadedAppsByUrl.set(productDetailsUrl, productDetails);
      loadedAppsByUrl.set(cartUrl, shoppingCart);
      window.history.replaceState(null, '', '/products/headphones-001');
      const root = getRoot();
      await createApplication([...createProductRoutes(), cartRoute]).start();

      return {
        productDetails: productDetails.element,
        shoppingCart: shoppingCart.element,
        cartCount: () => root.querySelector('#cart-count')?.textContent,
        status: () => root.querySelector('[role="status"]')?.textContent,
        async openCart() {
          root.querySelector<HTMLAnchorElement>('a[href="/cart"]')?.click();
          await vi.waitFor(() => {
            expect(shoppingCart.element.isConnected).toBe(true);
          });
        },
      };
    }

    const cartWith = (
      ...items: { productId: string; quantity: number }[]
    ) => ({ cart: { items } });

    it('keeps items across navigation and updates the open cart app', async () => {
      const shell = await startAtProduct([CART_ITEM_ADD_REQUESTED]);
      expect(shell.cartCount()).toBe('Cart: 0 items');

      const add = () =>
        shell.productDetails.dispatchEvent(
          createCartItemAddRequestEvent({
            productId: 'headphones-001',
            quantity: 1,
          }),
        );
      expect(add()).toBe(true);
      expect(shell.cartCount()).toBe('Cart: 1 item');
      expect(add()).toBe(true);
      expect(shell.cartCount()).toBe('Cart: 2 items');

      await shell.openCart();
      expect(shell.cartCount()).toBe('Cart: 2 items');
      const firstAppData = shell.shoppingCart.appData;
      expect(firstAppData).toEqual(
        cartWith({ productId: 'headphones-001', quantity: 2 }),
      );

      const update = (quantity: number) =>
        shell.shoppingCart.dispatchEvent(
          createCartItemUpdateRequestEvent({
            productId: 'headphones-001',
            quantity,
          }),
        );
      expect(update(5)).toBe(true);
      expect(shell.cartCount()).toBe('Cart: 5 items');
      expect(shell.shoppingCart.appData).toEqual(
        cartWith({ productId: 'headphones-001', quantity: 5 }),
      );
      // Snapshots already handed out never change.
      expect(firstAppData).toEqual(
        cartWith({ productId: 'headphones-001', quantity: 2 }),
      );

      expect(update(0)).toBe(true);
      expect(shell.cartCount()).toBe('Cart: 0 items');
      expect(shell.shoppingCart.appData).toEqual(cartWith());

      // The detached product app can no longer change the cart.
      expect(add()).toBe(false);
      expect(shell.cartCount()).toBe('Cart: 0 items');
      expect(shell.status()).toContain('cannot add cart items while inactive');
    });

    it('rejects requests the manifest does not list', async () => {
      const shell = await startAtProduct([CART_ITEM_UPDATE_REQUESTED]);

      expect(
        shell.productDetails.dispatchEvent(
          createCartItemAddRequestEvent({
            productId: 'headphones-001',
            quantity: 1,
          }),
        ),
      ).toBe(false);
      expect(shell.cartCount()).toBe('Cart: 0 items');
      expect(shell.status()).toContain('is not allowed to add cart items');
    });

    it('rejects adds while signed out but still allows updates', async () => {
      const shell = await startAtProduct([CART_ITEM_ADD_REQUESTED]);
      const setSignedIn = (signedIn: boolean) => {
        const control = getRoot().querySelector<HTMLInputElement>('#signed-in');

        if (!control) {
          throw new Error('Authentication control was not created.');
        }

        control.checked = signedIn;
        control.dispatchEvent(new Event('change'));
      };
      const add = () =>
        shell.productDetails.dispatchEvent(
          createCartItemAddRequestEvent({
            productId: 'headphones-001',
            quantity: 1,
          }),
        );

      setSignedIn(false);
      expect(add()).toBe(false);
      expect(shell.cartCount()).toBe('Cart: 0 items');
      expect(shell.status()).toContain('Sign in to add items to the cart.');

      setSignedIn(true);
      expect(add()).toBe(true);
      expect(shell.cartCount()).toBe('Cart: 1 item');

      setSignedIn(false);
      await shell.openCart();
      expect(
        shell.shoppingCart.dispatchEvent(
          createCartItemUpdateRequestEvent({
            productId: 'headphones-001',
            quantity: 0,
          }),
        ),
      ).toBe(true);
      expect(shell.cartCount()).toBe('Cart: 0 items');
    });

    it('clears the cart only for apps whose manifest lists it', async () => {
      const shell = await startAtProduct([
        CART_ITEM_ADD_REQUESTED,
        CART_CLEAR_REQUESTED,
      ]);
      shell.productDetails.dispatchEvent(
        createCartItemAddRequestEvent({
          productId: 'headphones-001',
          quantity: 2,
        }),
      );

      await shell.openCart();
      expect(
        shell.shoppingCart.dispatchEvent(createCartClearRequestEvent()),
      ).toBe(false);
      expect(shell.cartCount()).toBe('Cart: 2 items');
      expect(shell.status()).toContain('is not allowed to clear the cart');

      window.history.replaceState(null, '', '/products/headphones-001');
      window.dispatchEvent(new PopStateEvent('popstate'));
      await vi.waitFor(() => {
        expect(shell.productDetails.isConnected).toBe(true);
      });
      expect(
        shell.productDetails.dispatchEvent(createCartClearRequestEvent()),
      ).toBe(true);
      expect(shell.cartCount()).toBe('Cart: 0 items');
    });

    it('validates requests that were not made with the contract helpers', async () => {
      const shell = await startAtProduct([CART_ITEM_ADD_REQUESTED]);

      expect(
        shell.productDetails.dispatchEvent(
          new CustomEvent(CART_ITEM_ADD_REQUESTED, {
            detail: {
              productId: 'headphones-001',
              quantity: -1,
            },
            cancelable: true,
          }),
        ),
      ).toBe(false);
      expect(shell.cartCount()).toBe('Cart: 0 items');
      expect(shell.status()).toContain('whole number from 1 to 99');
    });
  });

  describe('architecture view', () => {
    const slotFor = (path: string) => {
      const slot = [...getRoot().querySelectorAll<HTMLElement>('.slot')].find(
        (item) => item.querySelector('.slot-path')?.textContent === path,
      );

      if (!slot) {
        throw new Error(`No slot was drawn for ${path}.`);
      }

      return slot;
    };
    const slotState = (path: string) =>
      slotFor(path).querySelector('.slot-state')?.textContent;
    const inspectorText = (part: string) =>
      getRoot().querySelector(`[data-part="${part}"]`)?.textContent;
    const stepOutcomes = () =>
      [...getRoot().querySelectorAll('.step')].map((step) => [
        step.querySelector('.step-name')?.firstChild?.textContent,
        step.querySelector('.step-outcome')?.textContent,
      ]);

    it('shows what each route holds as its micro-app is loaded and kept', async () => {
      const productList = createLoadedMicroApp({
        ...createManifest('product-list'),
        builtWith: ['Lit', 'React'],
      });
      const productDetails = createLoadedMicroApp(
        createManifest('product-details', []),
      );
      loadedAppsByUrl.set(productListUrl, productList);
      loadedAppsByUrl.set(productDetailsUrl, productDetails);
      window.history.replaceState(null, '', '/products');
      const application = createApplication(createProductRoutes());

      expect(slotState('/products')).toBe('Not loaded');

      const started = application.start();
      expect(slotState('/products')).toBe('Loading…');
      await started;

      expect(slotState('/products')).toBe('Mounted');
      expect(slotFor('/products').dataset.framework).toBe('react');
      expect(slotFor('/products').textContent).toContain('Lit + React');
      expect(slotFor('/products').querySelector('.framework-icon')).not.toBeNull();
      expect(
        getRoot().querySelector('.micro-app-card .framework-icon'),
      ).not.toBeNull();
      expect(slotState('/products/:productId')).toBe('Not loaded');

      productList.element.dispatchEvent(
        createMicroAppNavigationRequestEvent('/products/product-123'),
      );
      await vi.waitFor(() => {
        expect(slotState('/products/:productId')).toBe('Mounted');
      });

      expect(slotState('/products')).toBe('In memory');
      // A framework the shell does not know still works.
      expect(slotFor('/products/:productId').dataset.framework).toBe('other');
      expect(
        getRoot().querySelector('.micro-app-card .framework-icon'),
      ).toBeNull();
    });

    it('traces the load once, then reports the element as kept', async () => {
      const productList = createLoadedMicroApp(createManifest('product-list'));
      mockedLoadMicroApp.mockImplementation(async (_source, options) => {
        options?.onStage?.('fetch-manifest');
        options?.onStage?.('check-manifest');
        options?.onStage?.('import-module');
        return productList;
      });
      window.history.replaceState(null, '', '/products');
      await createApplication(createProductRoutes()).start();

      const duration = expect.stringMatching(/ ms$/u);
      expect(stepOutcomes()).toEqual([
        ['Match the URL', duration],
        ['Fetch the manifest', duration],
        ['Check the manifest', duration],
        ['Import the module', duration],
        ['Mount the element', duration],
      ]);

      window.dispatchEvent(new PopStateEvent('popstate'));
      await vi.waitFor(() => {
        expect(stepOutcomes()).toEqual([
          ['Match the URL', duration],
          ['Fetch the manifest', 'Kept'],
          ['Check the manifest', 'Kept'],
          ['Import the module', 'Kept'],
          ['Mount the element', duration],
        ]);
      });
    });

    it('marks the stage that failed, and loads again on retry', async () => {
      const productList = createLoadedMicroApp(createManifest('product-list'));
      mockedLoadMicroApp.mockImplementationOnce(async (_source, options) => {
        options?.onStage?.('fetch-manifest');
        throw new Error('Failed to fetch');
      });
      loadedAppsByUrl.set(productListUrl, productList);
      window.history.replaceState(null, '', '/products');
      await createApplication(createProductRoutes()).start();

      expect(slotState('/products')).toBe('Failed to load');
      expect(stepOutcomes()[1]).toEqual(['Fetch the manifest', 'Failed']);

      const historyLength = window.history.length;
      getRoot().querySelector<HTMLAnchorElement>('.load-retry')?.click();
      await vi.waitFor(() => {
        expect(slotState('/products')).toBe('Mounted');
      });
      expect(window.history.length).toBe(historyLength);
    });

    it('logs what crosses the boundary, with the reason for a refusal', async () => {
      const productList = createLoadedMicroApp(createManifest('product-list'));
      loadedAppsByUrl.set(productListUrl, productList);
      window.history.replaceState(null, '', '/products');
      await createApplication(createProductRoutes()).start();

      expect(inspectorText('messages')).toContain('shell → product-list');
      expect(inspectorText('inputs')).toContain('authenticated, Jane Doe');
      expect(inspectorText('permissions')).toContain('request navigationAllowed');
      expect(inspectorText('permissions')).toContain('clear the cartRefused');

      productList.element.dispatchEvent(createCartClearRequestEvent());

      const newest = getRoot().querySelector('.message');
      expect(newest?.textContent).toContain('product-list → shell');
      expect(newest?.textContent).toContain('cart-clear-requested');
      expect(newest?.textContent).toContain(
        'Refused: product-list is not allowed to clear the cart.',
      );
    });

    it('can be switched off', async () => {
      await createApplication([]).start();
      const layout = getRoot().querySelector<HTMLElement>('#shell-layout');
      const control =
        getRoot().querySelector<HTMLInputElement>('#architecture-view');

      expect(layout?.dataset.view).toBe('architecture');
      control?.click();
      expect(layout?.dataset.view).toBe('shop');
    });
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
