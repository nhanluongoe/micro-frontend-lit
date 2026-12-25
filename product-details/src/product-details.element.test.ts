import {
  MICRO_APP_NAVIGATION_REQUESTED,
  SHELL_CONTRACT_VERSION,
  type MicroAppNavigationRequestedDetailV1,
  type ShellContextV1,
} from '@micro-frontend-lit/micro-app-contract';
import {
  CART_ITEM_ADD_REQUESTED,
  COMMERCE_CONTRACT_VERSION,
} from '@micro-frontend-lit/micro-app-contract/commerce';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';

import './main';

const authenticatedContext: ShellContextV1 = {
  contractVersion: SHELL_CONTRACT_VERSION,
  identity: {
    user: {
      id: 'user-123',
      name: 'Jane Doe',
      email: 'jane@example.com',
    },
  },
  auth: { status: 'authenticated' },
  permissions: [],
};

async function mountProductDetails(
  appData: unknown = { productId: 'headphones-001' },
  stylesheetOutcome: 'load' | 'error' = 'load',
) {
  const element = document.createElement('product-details');
  element.shellContext = authenticatedContext;
  element.appData = appData;

  await act(async () => {
    document.body.append(element);
    await element.updateComplete;

    const stylesheet = shadowQuery<HTMLLinkElement>(
      element,
      'link[rel="stylesheet"]',
    );
    stylesheet.dispatchEvent(new Event(stylesheetOutcome));

    await element.updateComplete;
    await Promise.resolve();
  });

  return element;
}

function shadowQuery<T extends Element>(
  element: HTMLElementTagNameMap['product-details'],
  selector: string,
) {
  const match = element.shadowRoot?.querySelector<T>(selector);

  if (!match) {
    throw new Error(`Expected to find "${selector}" in the shadow root.`);
  }

  return match;
}

describe('<product-details>', () => {
  it('renders the selected product and reacts to shell property changes', async () => {
    const element = await mountProductDetails();

    expect(element.shadowRoot?.textContent).toContain('Wireless Headphones');
    expect(element.shadowRoot?.textContent).toContain('Signed in as Jane Doe.');

    await act(async () => {
      element.appData = { productId: 'keyboard-002' };
      element.shellContext = {
        ...authenticatedContext,
        identity: { user: null },
        auth: { status: 'anonymous' },
      };
      await element.updateComplete;
    });

    expect(element.shadowRoot?.textContent).toContain('Mechanical Keyboard');
    expect(element.shadowRoot?.textContent).toContain('Browsing as a guest.');
  });

  it('emits a generic shell navigation request from the back action', async () => {
    const element = await mountProductDetails();
    const receivedEvents: CustomEvent<MicroAppNavigationRequestedDetailV1>[] = [];
    const listener = vi.fn((event: Event) => {
      receivedEvents.push(
        event as CustomEvent<MicroAppNavigationRequestedDetailV1>,
      );
    });
    document.addEventListener(MICRO_APP_NAVIGATION_REQUESTED, listener, {
      once: true,
    });

    await act(async () => {
      shadowQuery<HTMLButtonElement>(element, '.back-button').click();
    });

    expect(listener).toHaveBeenCalledOnce();
    expect(receivedEvents[0].detail).toEqual({
      contractVersion: SHELL_CONTRACT_VERSION,
      to: '/products',
    });
    expect(receivedEvents[0].bubbles).toBe(true);
    expect(receivedEvents[0].composed).toBe(true);
    expect(receivedEvents[0].cancelable).toBe(true);
  });

  it('requests a cart add and reports whether the shell accepted it', async () => {
    const element = await mountProductDetails();
    const details: unknown[] = [];
    let accept = true;
    const listener = (event: Event) => {
      details.push((event as CustomEvent).detail);

      if (!accept) {
        event.preventDefault();
      }
    };
    document.addEventListener(CART_ITEM_ADD_REQUESTED, listener);

    const click = () =>
      act(async () => {
        shadowQuery<HTMLButtonElement>(element, '.add-to-cart-button').click();
      });
    const resultText = () =>
      shadowQuery<HTMLElement>(element, '.add-to-cart-result').textContent;

    await click();
    expect(resultText()).toBe('Wireless Headphones added to cart.');

    accept = false;
    await click();
    expect(resultText()).toBe('Wireless Headphones could not be added.');

    document.removeEventListener(CART_ITEM_ADD_REQUESTED, listener);

    const expectedDetail = {
      contractVersion: COMMERCE_CONTRACT_VERSION,
      productId: 'headphones-001',
      quantity: 1,
    };
    expect(details).toEqual([expectedDetail, expectedDetail]);

    await act(async () => {
      element.appData = { productId: 'keyboard-002' };
      await element.updateComplete;
    });
    expect(resultText()).toBe('');
  });

  it('disables adding to the cart while signed out', async () => {
    const element = await mountProductDetails();
    const listener = vi.fn();
    document.addEventListener(CART_ITEM_ADD_REQUESTED, listener);
    const addButton = shadowQuery<HTMLButtonElement>(
      element,
      '.add-to-cart-button',
    );
    const setShellContext = (shellContext: ShellContextV1) =>
      act(async () => {
        element.shellContext = shellContext;
        await element.updateComplete;
      });

    expect(addButton.disabled).toBe(false);

    await setShellContext({
      ...authenticatedContext,
      identity: { user: null },
      auth: { status: 'anonymous' },
    });
    addButton.click();

    expect(addButton.disabled).toBe(true);
    expect(listener).not.toHaveBeenCalled();
    expect(
      shadowQuery<HTMLElement>(element, '.add-to-cart-result').textContent,
    ).toBe('Sign in to add this to your cart.');

    await setShellContext(authenticatedContext);
    expect(addButton.disabled).toBe(false);

    document.removeEventListener(CART_ITEM_ADD_REQUESTED, listener);
  });

  it('renders safe errors for invalid appData and unknown products', async () => {
    const invalidDataElement = await mountProductDetails({ productId: '../x' });

    expect(
      shadowQuery<HTMLElement>(invalidDataElement, '[role="alert"]').textContent,
    ).toContain('Invalid product-details appData');

    invalidDataElement.remove();
    const unknownProductElement = await mountProductDetails({
      productId: 'unknown-999',
    });

    expect(
      shadowQuery<HTMLElement>(unknownProductElement, '[role="alert"]')
        .textContent,
    ).toContain('Product not found');
  });

  it('reports a stylesheet loading failure without mounting React', async () => {
    const element = await mountProductDetails(undefined, 'error');

    expect(shadowQuery<HTMLElement>(element, '[role="alert"]').textContent).toBe(
      'Unable to load the product details styles.',
    );
    expect(
      element.shadowRoot?.querySelector('#product-details-root')?.textContent,
    ).toBe('');
  });
});
