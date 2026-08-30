import {
  MICRO_APP_NAVIGATION_REQUESTED,
  type MicroAppNavigationRequestedDetailV1,
} from '@micro-frontend-lit/micro-app-contract';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';

import './main';

async function mountProductList(
  stylesheetOutcome: 'load' | 'error' = 'load',
) {
  const element = document.createElement('product-list');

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
  element: HTMLElementTagNameMap['product-list'],
  selector: string,
) {
  const match = element.shadowRoot?.querySelector<T>(selector);

  if (!match) {
    throw new Error(`Expected to find "${selector}" in the shadow root.`);
  }

  return match;
}

describe('<product-list>', () => {
  it('renders products and emits a shell navigation request', async () => {
    const element = await mountProductList();
    const receivedEvents: CustomEvent<MicroAppNavigationRequestedDetailV1>[] = [];
    const listener = vi.fn((event: Event) => {
      receivedEvents.push(
        event as CustomEvent<MicroAppNavigationRequestedDetailV1>,
      );
    });
    document.addEventListener(MICRO_APP_NAVIGATION_REQUESTED, listener, {
      once: true,
    });

    expect(element.shadowRoot?.textContent).toContain('Wireless Headphones');
    expect(element.shadowRoot?.querySelectorAll('.product-card')).toHaveLength(3);

    await act(async () => {
      shadowQuery<HTMLButtonElement>(
        element,
        'button[aria-label="View Wireless Headphones"]',
      ).click();
    });

    expect(listener).toHaveBeenCalledOnce();
    expect(receivedEvents[0].detail).toEqual({
      contractVersion: 1,
      to: '/products/headphones-001',
    });
    expect(receivedEvents[0].bubbles).toBe(true);
    expect(receivedEvents[0].composed).toBe(true);
    expect(receivedEvents[0].cancelable).toBe(true);

  });

  it('reports a stylesheet loading failure without mounting React', async () => {
    const element = await mountProductList('error');

    expect(shadowQuery<HTMLElement>(element, '[role="alert"]').textContent).toBe(
      'Unable to load the product list styles.',
    );
    expect(
      element.shadowRoot?.querySelector('#product-list-root')?.textContent,
    ).toBe('');
  });
});
