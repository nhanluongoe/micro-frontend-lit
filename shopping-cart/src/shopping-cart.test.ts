import { MICRO_APP_NAVIGATION_REQUESTED } from '@micro-frontend-lit/micro-app-contract';
import {
  CART_ITEM_UPDATE_REQUESTED,
  COMMERCE_CONTRACT_VERSION,
  type CartItemV1,
} from '@micro-frontend-lit/micro-app-contract/commerce';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import './main';

type ShoppingCart = HTMLElementTagNameMap['shopping-cart'];

function appDataWith(...items: CartItemV1[]) {
  return { cart: { contractVersion: COMMERCE_CONTRACT_VERSION, items } };
}

async function mountCart(appData: unknown): Promise<ShoppingCart> {
  const element = document.createElement('shopping-cart');
  // The shell also sets properties before it attaches the element.
  element.appData = appData;
  document.body.append(element);
  await nextTick();
  return element;
}

function text(element: ShoppingCart, selector = '.shopping-cart') {
  return element.shadowRoot?.querySelector(selector)?.textContent?.trim();
}

function button(element: ShoppingCart, label: string): HTMLButtonElement {
  const match = [
    ...(element.shadowRoot?.querySelectorAll('button') ?? []),
  ].find(
    (candidate) =>
      (candidate.getAttribute('aria-label') ?? candidate.textContent?.trim()) ===
      label,
  );

  if (!match) {
    throw new Error(`Expected to find a "${label}" button.`);
  }

  return match;
}

describe('<shopping-cart>', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('renders appData set before connection and replaces it on change', async () => {
    const element = await mountCart(
      appDataWith(
        { productId: 'headphones-001', quantity: 2 },
        { productId: 'keyboard-002', quantity: 1 },
      ),
    );

    expect(text(element)).toContain('Wireless Headphones');
    expect(text(element, '.line-total')).toBe('$258.00');
    expect(text(element, '.subtotal strong')).toBe('$347.00');

    element.appData = appDataWith({ productId: 'keyboard-002', quantity: 3 });
    await nextTick();

    expect(text(element)).not.toContain('Wireless Headphones');
    expect(text(element, '.subtotal strong')).toBe('$267.00');
  });

  it('puts its styles in the shadow root', async () => {
    const element = await mountCart(appDataWith());

    expect(element.shadowRoot?.querySelector('style')?.textContent).toContain(
      ':host',
    );
  });

  it('requests changes and leaves the quantity to the shell', async () => {
    const element = await mountCart(
      appDataWith({ productId: 'headphones-001', quantity: 2 }),
    );
    const events: CustomEvent[] = [];
    // Listen outside the element, as events must leave the shadow root.
    const listener = (event: Event) => events.push(event as CustomEvent);
    document.addEventListener(CART_ITEM_UPDATE_REQUESTED, listener);

    button(element, 'Increase quantity of Wireless Headphones').click();
    button(element, 'Decrease quantity of Wireless Headphones').click();
    button(element, 'Remove Wireless Headphones').click();
    await nextTick();
    document.removeEventListener(CART_ITEM_UPDATE_REQUESTED, listener);

    expect(events.map((event) => event.detail.quantity)).toEqual([3, 1, 0]);
    expect(events[0].detail).toEqual({
      contractVersion: COMMERCE_CONTRACT_VERSION,
      productId: 'headphones-001',
      quantity: 3,
    });
    // No new appData arrived, so the display must not have changed.
    expect(text(element, '.quantity-value')).toBe('2');
  });

  it('shows an error when the shell rejects a change', async () => {
    const element = await mountCart(
      appDataWith({ productId: 'headphones-001', quantity: 1 }),
    );
    element.addEventListener(
      CART_ITEM_UPDATE_REQUESTED,
      (event) => event.preventDefault(),
      { once: true },
    );

    button(element, 'Increase quantity of Wireless Headphones').click();
    await nextTick();

    expect(text(element, '[role="alert"]')).toBe(
      'Wireless Headphones could not be updated.',
    );
  });

  it('keeps quantities within the contract limits', async () => {
    const element = await mountCart(
      appDataWith(
        { productId: 'headphones-001', quantity: 1 },
        { productId: 'keyboard-002', quantity: 99 },
      ),
    );

    expect(
      button(element, 'Decrease quantity of Wireless Headphones').disabled,
    ).toBe(true);
    expect(
      button(element, 'Increase quantity of Mechanical Keyboard').disabled,
    ).toBe(true);
  });

  it('shows items it has no product data for', async () => {
    const element = await mountCart(
      appDataWith(
        { productId: 'new-product-9', quantity: 1 },
        { productId: 'keyboard-002', quantity: 1 },
      ),
    );

    expect(text(element)).toContain('new-product-9');
    expect(text(element)).toContain('Price unavailable');
    expect(text(element, '.subtotal strong')).toBe('$89.00');
    expect(text(element, '.note')).toContain('leaves out items');
  });

  it('links an empty cart back to the products', async () => {
    const element = await mountCart(appDataWith());
    const listener = vi.fn();
    document.addEventListener(MICRO_APP_NAVIGATION_REQUESTED, listener, {
      once: true,
    });

    expect(text(element)).toContain('Your cart is empty.');
    button(element, 'Browse products').click();

    expect(listener.mock.calls[0][0].detail.to).toBe('/products');
  });

  it('asks the shell to open checkout', async () => {
    const element = await mountCart(
      appDataWith({ productId: 'headphones-001', quantity: 1 }),
    );
    const listener = vi.fn();
    document.addEventListener(MICRO_APP_NAVIGATION_REQUESTED, listener, {
      once: true,
    });

    button(element, 'Checkout').click();

    expect(listener.mock.calls[0][0].detail.to).toBe('/checkout');
  });

  it('shows a safe error for invalid appData', async () => {
    const element = await mountCart({ cart: 'nope' });

    expect(text(element, '[role="alert"]')).toContain('Invalid cart snapshot');
  });

  it('renders the newest appData when the cached element is reattached', async () => {
    const element = await mountCart(
      appDataWith({ productId: 'headphones-001', quantity: 1 }),
    );
    element.remove();
    await nextTick();
    expect(text(element)).toBeUndefined();

    element.appData = appDataWith({ productId: 'keyboard-002', quantity: 4 });
    document.body.append(element);
    await nextTick();

    expect(text(element)).toContain('Mechanical Keyboard');
    expect(text(element, '.quantity-value')).toBe('4');
    expect(element.shadowRoot?.querySelectorAll('style')).toHaveLength(1);
  });
});
