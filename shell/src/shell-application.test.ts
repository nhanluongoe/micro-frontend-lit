import {
  createMicroAppNavigationRequestEvent,
  MICRO_APP_NAVIGATION_CAPABILITY,
  MICRO_APP_NAVIGATION_REQUESTED,
  SHELL_CONTRACT_NAME,
  SHELL_CONTRACT_VERSION,
  type MicroAppManifestV1,
  type ShellMicroAppElementV1,
} from '@micro-frontend-lit/micro-app-contract';
import { loadMicroApp } from '@micro-frontend-lit/micro-app-loader';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ShellApplication } from './shell-application';

vi.mock('@micro-frontend-lit/micro-app-loader', () => ({
  loadMicroApp: vi.fn(),
}));

const manifest: MicroAppManifestV1 = {
  manifestVersion: 1,
  id: 'example-app',
  version: '1.2.3',
  element: 'example-app',
  shellContract: {
    name: SHELL_CONTRACT_NAME,
    version: SHELL_CONTRACT_VERSION,
  },
  assets: {
    javascript: './main.js',
    styles: ['./main.css'],
  },
  capabilities: {
    consumes: ['identity', 'auth'],
    requests: [MICRO_APP_NAVIGATION_CAPABILITY],
  },
};

const mockedLoadMicroApp = vi.mocked(loadMicroApp);

describe('ShellApplication', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="root"></div>';
    window.history.replaceState(null, '', '/');
    vi.resetAllMocks();
  });

  it('mounts a loaded app and updates its shell context', async () => {
    const element = document.createElement(
      manifest.element,
    ) as ShellMicroAppElementV1;
    mockedLoadMicroApp.mockResolvedValue({
      manifest,
      manifestUrl: 'https://cdn.example.com/example-app/manifest.json',
      assets: {
        javascript: 'https://cdn.example.com/example-app/main.js',
        styles: ['https://cdn.example.com/example-app/main.css'],
      },
      element,
    });

    const root = document.querySelector<HTMLElement>('#root');

    if (!root) {
      throw new Error('Test root was not created.');
    }

    const application = new ShellApplication(root, [
      'https://registry.example.com/example-app.json',
    ]);
    await application.start();

    expect(mockedLoadMicroApp).toHaveBeenCalledOnce();
    expect(root.querySelector('example-app')).toBe(element);
    expect(root.textContent).toContain('example-app v1.2.3');
    expect(element.shellContext.identity.user?.name).toBe('Jane Doe');

    const authControl = root.querySelector<HTMLInputElement>('#signed-in');

    if (!authControl) {
      throw new Error('Authentication control was not created.');
    }

    authControl.checked = false;
    authControl.dispatchEvent(new Event('change'));

    expect(element.shellContext.auth.status).toBe('anonymous');
    expect(element.shellContext.identity.user).toBeNull();

    const navigationAccepted = element.dispatchEvent(
      createMicroAppNavigationRequestEvent('/products/product-123'),
    );

    expect(navigationAccepted).toBe(true);
    expect(window.location.pathname).toBe('/products/product-123');
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'at the request of example-app',
    );

    const externalNavigationAccepted = element.dispatchEvent(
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
    expect(window.location.pathname).toBe('/products/product-123');
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'to must be a shell-relative path',
    );
  });

  it('rejects navigation from an app without the capability', async () => {
    const element = document.createElement(
      manifest.element,
    ) as ShellMicroAppElementV1;
    mockedLoadMicroApp.mockResolvedValue({
      manifest: {
        ...manifest,
        capabilities: { ...manifest.capabilities, requests: [] },
      },
      manifestUrl: 'https://cdn.example.com/example-app/manifest.json',
      assets: {
        javascript: 'https://cdn.example.com/example-app/main.js',
        styles: ['https://cdn.example.com/example-app/main.css'],
      },
      element,
    });
    const root = document.querySelector<HTMLElement>('#root');

    if (!root) {
      throw new Error('Test root was not created.');
    }

    const application = new ShellApplication(root, [
      'https://registry.example.com/example-app.json',
    ]);
    await application.start();

    const navigationAccepted = element.dispatchEvent(
      createMicroAppNavigationRequestEvent('/products/product-123'),
    );

    expect(navigationAccepted).toBe(false);
    expect(window.location.pathname).toBe('/');
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'is not allowed to request navigation',
    );
  });

  it('reports when no manifest URLs are configured', async () => {
    const root = document.querySelector<HTMLElement>('#root');

    if (!root) {
      throw new Error('Test root was not created.');
    }

    const application = new ShellApplication(root, []);
    await application.start();

    expect(mockedLoadMicroApp).not.toHaveBeenCalled();
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'No micro-app manifests were configured.',
    );
  });
});
