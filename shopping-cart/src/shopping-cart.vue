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

    <template v-else>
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
    </template>

    <p v-if="updateError" class="error" role="alert">{{ updateError }}</p>
  </section>
</template>

<style>
:host {
  display: block;
  color: #172033;
  font-family:
    Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
    "Segoe UI", sans-serif;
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
  outline: 3px solid rgb(37 99 235 / 25%);
  outline-offset: 2px;
}

.shopping-cart {
  display: grid;
  gap: 1.25rem;
}

h1 {
  font-size: clamp(1.75rem, 5vw, 2.5rem);
}

h1:focus {
  outline: none;
}

.lines {
  display: grid;
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.line {
  display: grid;
  grid-template-columns: 1fr auto 6rem auto;
  align-items: center;
  gap: 1rem 1.5rem;
  border: 1px solid #dbe1ea;
  border-radius: 0.75rem;
  padding: 1rem 1.25rem;
  background: #ffffff;
}

.line-product h2 {
  font-size: 1rem;
}

.line-product p,
.note {
  margin-top: 0.25rem;
  color: #5d6675;
  font-size: 0.875rem;
}

.quantity {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.quantity button {
  width: 2.25rem;
  height: 2.25rem;
  border: 1px solid #c9d2e1;
  border-radius: 0.5rem;
  background: #ffffff;
  color: #172033;
  font-weight: 700;
}

.quantity button:hover:not(:disabled) {
  background: #eef2f8;
}

.quantity button:disabled {
  color: #a3acba;
  cursor: not-allowed;
}

.quantity-value {
  min-width: 2rem;
  font-weight: 700;
  text-align: center;
}

.quantity-value,
.line-total,
.subtotal {
  font-variant-numeric: tabular-nums;
}

.line-total {
  font-weight: 700;
  text-align: right;
}

.link-button {
  border: 0;
  padding: 0.375rem 0;
  background: transparent;
  color: #2563eb;
  font-weight: 700;
}

.link-button:hover {
  text-decoration: underline;
}

.primary-button {
  justify-self: end;
  border: 0;
  border-radius: 0.625rem;
  padding: 0.75rem 1.25rem;
  background: #2563eb;
  color: #ffffff;
  font-weight: 700;
}

.primary-button:hover {
  background: #1d4ed8;
}

.subtotal {
  display: flex;
  justify-content: flex-end;
  align-items: baseline;
  gap: 1rem;
}

.subtotal strong {
  font-size: 1.5rem;
}

.note {
  text-align: right;
}

.empty-state {
  display: grid;
  justify-items: start;
  gap: 0.5rem;
  border: 1px dashed #c9d2e1;
  border-radius: 0.75rem;
  padding: 2rem;
  background: #ffffff;
}

.empty-state p {
  color: #5d6675;
}

.error {
  color: #b42318;
  font-weight: 700;
}

@media (max-width: 42rem) {
  .line {
    grid-template-columns: 1fr auto;
  }

  .line-total {
    text-align: left;
  }

  .line .link-button {
    justify-self: end;
  }
}
</style>
