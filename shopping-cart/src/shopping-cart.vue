<script setup lang="ts">
import { createMicroAppNavigationRequestEvent } from '@micro-frontend-lit/micro-app-contract';
import {
  createCartItemUpdateRequestEvent,
  MAX_CART_ITEM_QUANTITY,
} from '@micro-frontend-lit/micro-app-contract/commerce';
import { computed, nextTick, ref, useHost, useTemplateRef } from 'vue';

import { parseShoppingCartAppData } from './app-data';
import { findProduct, formatPrice } from './products';

interface CartLine {
  productId: string;
  name: string;
  quantity: number;
  /** Undefined when this app does not know the product. */
  priceInCents?: number;
}

const props = defineProps<{ appData?: unknown }>();
const host = useHost();
const title = useTemplateRef<HTMLHeadingElement>('title');
const updateError = ref('');

// The shell owns the cart. It assigns new appData after each change, and this
// recomputes, so there is no local copy of the quantities to keep in step.
const view = computed((): { lines: CartLine[]; error?: string } => {
  try {
    const { cart } = parseShoppingCartAppData(props.appData);

    return {
      lines: cart.items.map(({ productId, quantity }) => {
        const product = findProduct(productId);

        return {
          productId,
          quantity,
          name: product?.name ?? productId,
          priceInCents: product?.priceInCents,
        };
      }),
    };
  } catch (error) {
    return {
      lines: [],
      error: error instanceof Error ? error.message : String(error),
    };
  }
});

const subtotalInCents = computed(() =>
  view.value.lines.reduce(
    (total, line) => total + (line.priceInCents ?? 0) * line.quantity,
    0,
  ),
);
const hasUnknownPrice = computed(() =>
  view.value.lines.some((line) => line.priceInCents === undefined),
);

function requestQuantity(line: CartLine, quantity: number): boolean {
  // Dispatch from the host element: Vue's emit() creates events that do not
  // bubble and that the shell cannot reject.
  const accepted =
    host?.dispatchEvent(
      createCartItemUpdateRequestEvent({
        productId: line.productId,
        quantity,
      }),
    ) ?? false;

  updateError.value = accepted ? '' : `${line.name} could not be updated.`;
  return accepted;
}

async function removeLine(line: CartLine) {
  if (requestQuantity(line, 0)) {
    // The focused button is gone, so move focus somewhere predictable.
    await nextTick();
    title.value?.focus();
  }
}

function goTo(path: '/products' | '/checkout') {
  host?.dispatchEvent(createMicroAppNavigationRequestEvent(path));
}
</script>

<template>
  <section class="shopping-cart" aria-labelledby="cart-title">
    <h1 id="cart-title" ref="title" tabindex="-1">Your cart</h1>

    <p v-if="view.error" class="error" role="alert">{{ view.error }}</p>

    <div v-else-if="view.lines.length === 0" class="empty-state">
      <p>Your cart is empty.</p>
      <button class="link-button" type="button" @click="goTo('/products')">
        Browse products
      </button>
    </div>

    <div v-else class="layout">
      <ul class="lines">
        <li v-for="line in view.lines" :key="line.productId" class="line">
          <div class="line-product">
            <h2>{{ line.name }}</h2>
            <p>
              {{
                line.priceInCents === undefined
                  ? 'Price unavailable'
                  : `${formatPrice(line.priceInCents)} each`
              }}
            </p>
          </div>

          <div
            class="quantity"
            role="group"
            :aria-label="`Quantity of ${line.name}`"
          >
            <button
              type="button"
              :aria-label="`Decrease quantity of ${line.name}`"
              :disabled="line.quantity <= 1"
              @click="requestQuantity(line, line.quantity - 1)"
            >
              −
            </button>
            <span class="quantity-value">{{ line.quantity }}</span>
            <button
              type="button"
              :aria-label="`Increase quantity of ${line.name}`"
              :disabled="line.quantity >= MAX_CART_ITEM_QUANTITY"
              @click="requestQuantity(line, line.quantity + 1)"
            >
              +
            </button>
          </div>

          <p class="line-total">
            {{
              line.priceInCents === undefined
                ? '—'
                : formatPrice(line.priceInCents * line.quantity)
            }}
          </p>

          <button
            class="link-button"
            type="button"
            :aria-label="`Remove ${line.name}`"
            @click="removeLine(line)"
          >
            Remove
          </button>
        </li>
      </ul>

      <div class="summary">
        <p class="subtotal">
          <span>Subtotal</span>
          <strong>{{ formatPrice(subtotalInCents) }}</strong>
        </p>
        <p v-if="hasUnknownPrice" class="note">
          The subtotal leaves out items with no available price.
        </p>
        <button class="primary-button" type="button" @click="goTo('/checkout')">
          Checkout
        </button>
      </div>
    </div>

    <p v-if="updateError" class="error" role="alert">{{ updateError }}</p>
  </section>
</template>

<style>
/* The shell's design tokens reach this shadow root. The fallbacks are for running alone. */
:host {
  --ink: var(--shell-ink, #0c2344);
  --ink-muted: var(--shell-ink-muted, #4d5b70);
  --line: var(--shell-line, #d3dbe6);
  --radius: var(--shell-radius, 0.5rem);
  --danger: var(--shell-danger, #b3261e);
  /* This app's own. */
  --accent: #17693a;
  --accent-dark: #0f4d29;
  --accent-tint: #e6f6ec;

  display: block;
  color: var(--ink);
  font-family: var(--shell-font-sans, system-ui, sans-serif);
  line-height: 1.5;
}

h1,
h2,
p {
  margin: 0;
}

button {
  font: inherit;
  cursor: pointer;
}

button:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}

.shopping-cart {
  display: grid;
  gap: 1.75rem;
}

h1 {
  font-size: clamp(2rem, 4vw, 2.75rem);
  letter-spacing: -0.02em;
  line-height: 1.1;
}

h1:focus {
  outline: none;
}

.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 15rem;
  align-items: start;
  gap: 2rem clamp(1.5rem, 4vw, 3rem);
}

.lines {
  margin: 0;
  border-top: 1px solid var(--line);
  padding: 0;
  list-style: none;
}

.line {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 5.5rem;
  align-items: center;
  gap: 0.25rem 1.5rem;
  border-bottom: 1px solid var(--line);
  padding: 1.125rem 0;
}

.line-product h2 {
  font-size: 1.0625rem;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.line-product p,
.note {
  color: var(--ink-muted);
  font-size: 0.9375rem;
}

.quantity {
  display: flex;
  align-items: center;
  border: 1px solid var(--line);
  border-radius: var(--radius);
}

.quantity button {
  width: 2.5rem;
  height: 2.5rem;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--accent);
  font-size: 1.125rem;
  font-weight: 600;
}

.quantity button:hover:not(:disabled) {
  background: var(--accent-tint);
}

.quantity button:disabled {
  color: #94a0b1;
  cursor: not-allowed;
}

.quantity-value {
  min-width: 1.75rem;
  font-weight: 600;
  text-align: center;
}

.quantity-value,
.line-total,
.subtotal {
  font-variant-numeric: tabular-nums;
}

.line-total {
  font-weight: 600;
  text-align: right;
}

.link-button {
  justify-self: start;
  border: 0;
  padding: 0.25rem 0;
  background: transparent;
  color: var(--accent);
  font-weight: 600;
}

.link-button:hover {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

.summary {
  display: grid;
  gap: 1rem;
  border-radius: var(--radius);
  padding: 1.25rem;
  background: var(--accent-tint);
}

.subtotal strong {
  display: block;
  font-size: 1.75rem;
  font-weight: 600;
  line-height: 1.2;
}

.primary-button {
  border: 0;
  border-radius: var(--radius);
  padding: 0.75rem 1.5rem;
  background: var(--accent);
  color: #ffffff;
  font-weight: 600;
}

.primary-button:hover {
  background: var(--accent-dark);
}

.empty-state {
  display: grid;
  justify-items: start;
  gap: 0.5rem;
  border-radius: var(--radius);
  padding: 2rem;
  background: var(--accent-tint);
}

.error {
  color: var(--danger);
  font-weight: 600;
}

@media (max-width: 54rem) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 34rem) {
  .line {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .line-product {
    grid-column: 1 / -1;
  }
}
</style>
