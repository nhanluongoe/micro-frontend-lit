import {
  MICRO_APP_NAVIGATION_REQUESTED,
  SHELL_CONTRACT_VERSION,
  type ShellContextV1,
} from '@micro-frontend-lit/micro-app-contract';
import {
  CART_CLEAR_REQUESTED,
  COMMERCE_CONTRACT_VERSION,
  type CartItemV1,
} from '@micro-frontend-lit/micro-app-contract/commerce';
import { afterEach, describe, expect, it, vi } from 'vitest';

import './main';

type OrderCheckout = HTMLElementTagNameMap['order-checkout'];

const authenticatedContext: ShellContextV1 = {
  contractVersion: SHELL_CONTRACT_VERSION,
  identity: {
    user: { id: 'user-123', name: 'Jane Doe', email: 'jane@example.com' },
  },
  auth: { status: 'authenticated' },
  permissions: [],
};
const anonymousContext: ShellContextV1 = {
  ...authenticatedContext,
  identity: { user: null },
  auth: { status: 'anonymous' },
};

function appDataWith(...items: CartItemV1[]) {
  return { cart: { contractVersion: COMMERCE_CONTRACT_VERSION, items } };
}

function mountPoint(element: OrderCheckout): Element | null | undefined {
  return element.shadowRoot?.querySelector('#order-checkout-root');
}

function root(element: OrderCheckout): ShadowRoot {
  // Angular's shadow root sits inside the one that Lit creates.
  const shadowRoot = mountPoint(element)?.firstElementChild?.shadowRoot;

  if (!shadowRoot) {
    throw new Error('Expected the checkout to be mounted.');
  }

  return shadowRoot;
}

function text(element: OrderCheckout): string {
  // Collapse template whitespace, and skip the <style> element.
  return (
    root(element).querySelector('.checkout')?.textContent ?? ''
  ).replace(/\s+/gu, ' ');
}

function field(element: OrderCheckout, id: string) {
  const match = root(element).querySelector<HTMLInputElement>(`#${id}`);

  if (!match) {
    throw new Error(`Expected to find the ${id} field.`);
  }

  return match;
}

function type(element: OrderCheckout, id: string, value: string) {
  const input = field(element, id);
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function click(element: OrderCheckout, label: string) {
  const match = [...root(element).querySelectorAll('button')].find(
    (button) => button.textContent?.trim() === label,
  );

  if (!match) {
    throw new Error(`Expected to find a "${label}" button.`);
  }

  match.click();
}

async function mountCheckout(
  appData: unknown,
  shellContext = authenticatedContext,
): Promise<OrderCheckout> {
  const element = document.createElement('order-checkout');
  element.shellContext = shellContext;
  element.appData = appData;
  document.body.append(element);
  await vi.waitFor(() => expect(text(element)).not.toBe(''));
  return element;
}

const headphones = { productId: 'headphones-001', quantity: 2 };

describe('<order-checkout>', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('shows the shell cart and fills in the signed-in user', async () => {
    const element = await mountCheckout(
      appDataWith(headphones, { productId: 'keyboard-002', quantity: 1 }),
    );

    expect(text(element)).toContain('2 × Wireless Headphones');
    expect(text(element)).toContain('$347.00');
    expect(field(element, 'name').value).toBe('Jane Doe');
    expect(field(element, 'email').value).toBe('jane@example.com');
    expect(root(element).textContent).toContain(':host');
  });

  it('places a valid order by asking the shell to clear the cart', async () => {
    const element = await mountCheckout(appDataWith(headphones));
    const details: unknown[] = [];
    // Act as the shell: listen outside, and supply an empty cart during the event.
    const listener = (event: Event) => {
      details.push((event as CustomEvent).detail);
      element.appData = appDataWith();
    };
    document.addEventListener(CART_CLEAR_REQUESTED, listener);

    type(element, 'address', '1 Example Street');
    click(element, 'Place order');
    await vi.waitFor(() => expect(text(element)).toContain('Order placed'));
    document.removeEventListener(CART_CLEAR_REQUESTED, listener);

    expect(details).toEqual([{ contractVersion: COMMERCE_CONTRACT_VERSION }]);
    expect(text(element)).toContain('2 items, $258.00 in total');
    expect(root(element).activeElement?.id).toBe('checkout-title');
  });

  it('does not place an order with invalid details', async () => {
    const element = await mountCheckout(appDataWith(headphones));
    const listener = vi.fn();
    element.addEventListener(CART_CLEAR_REQUESTED, listener);

    type(element, 'email', 'not-an-email');
    type(element, 'address', '   ');
    click(element, 'Place order');

    await vi.waitFor(() => {
      expect(text(element)).toContain('Enter a valid email address.');
    });
    expect(text(element)).toContain('Enter a delivery address.');
    expect(text(element)).not.toContain('Enter your name.');
    expect(root(element).activeElement?.id).toBe('email');
    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps the form when the shell rejects the request', async () => {
    const element = await mountCheckout(appDataWith(headphones));
    element.addEventListener(CART_CLEAR_REQUESTED, (event) =>
      event.preventDefault(),
    );

    type(element, 'address', '1 Example Street');
    click(element, 'Place order');

    await vi.waitFor(() => {
      expect(text(element)).toContain('Your order could not be placed.');
    });
    expect(field(element, 'address').value).toBe('1 Example Street');
  });

  it('hides the form and forgets its contents on sign-out', async () => {
    const element = await mountCheckout(appDataWith(headphones));
    type(element, 'address', '1 Example Street');

    element.shellContext = anonymousContext;
    await vi.waitFor(() => {
      expect(text(element)).toContain('Sign in to place your order.');
    });
    expect(root(element).querySelector('form')).toBeNull();

    element.shellContext = authenticatedContext;
    await vi.waitFor(() => {
      expect(field(element, 'name').value).toBe('Jane Doe');
    });
    expect(field(element, 'address').value).toBe('');
  });

  it('does not sell items it has no price for', async () => {
    const element = await mountCheckout(
      appDataWith({ productId: 'new-product-9', quantity: 1 }),
    );

    expect(text(element)).toContain('1 × new-product-9');
    expect(text(element)).toContain('Price unavailable');
    expect(
      root(element).querySelector<HTMLButtonElement>('[type="submit"]')
        ?.disabled,
    ).toBe(true);
  });

  it('handles an empty cart and invalid appData', async () => {
    const element = await mountCheckout(appDataWith());
    const listener = vi.fn();
    document.addEventListener(MICRO_APP_NAVIGATION_REQUESTED, listener, {
      once: true,
    });

    click(element, 'Browse products');
    expect(listener.mock.calls[0][0].detail.to).toBe('/products');

    element.appData = { cart: 'nope' };
    await vi.waitFor(() => {
      expect(text(element)).toContain('Invalid cart snapshot');
    });
  });

  it('mounts again with the newest appData when reattached', async () => {
    const element = await mountCheckout(appDataWith(headphones));

    element.remove();
    expect(mountPoint(element)?.childElementCount).toBe(0);

    element.appData = appDataWith({ productId: 'monitor-003', quantity: 1 });
    document.body.append(element);

    await vi.waitFor(() => expect(text(element)).toContain('4K Monitor'));
    expect(mountPoint(element)?.childElementCount).toBe(1);
  });
});
