/**
 * Commerce events and data, published as `micro-app-contract/commerce`.
 *
 * It is separate from the core contract, and has its own version, so a shell
 * without a cart can use routing and identity without depending on this file.
 */
export const COMMERCE_CONTRACT_VERSION = 1 as const;

/** Lets an app add items. It does not let the app change what is already there. */
export const CART_ITEM_ADD_CAPABILITY = 'cartItemAdd' as const;
/** Lets an app change the quantity of, or remove, items already in the cart. */
export const CART_ITEM_UPDATE_CAPABILITY = 'cartItemUpdate' as const;
/** Lets an app empty the cart, for example once an order is placed. */
export const CART_CLEAR_CAPABILITY = 'cartClear' as const;

export const CART_ITEM_ADD_REQUESTED = 'cart-item-add-requested' as const;
export const CART_ITEM_UPDATE_REQUESTED =
  'cart-item-update-requested' as const;
export const CART_CLEAR_REQUESTED = 'cart-clear-requested' as const;

export const MAX_CART_ITEM_QUANTITY = 99;

export interface CartItemV1 {
  readonly productId: string;
  readonly quantity: number;
}

export interface CartSnapshotV1 {
  readonly contractVersion: typeof COMMERCE_CONTRACT_VERSION;
  readonly items: readonly CartItemV1[];
}

export interface CartItemAddRequestedDetailV1 extends CartItemV1 {
  contractVersion: typeof COMMERCE_CONTRACT_VERSION;
}

/** `quantity` is the new total for the item, not a difference. Zero removes it. */
export interface CartItemUpdateRequestedDetailV1 extends CartItemV1 {
  contractVersion: typeof COMMERCE_CONTRACT_VERSION;
}

export interface CartClearRequestedDetailV1 {
  contractVersion: typeof COMMERCE_CONTRACT_VERSION;
}

function expectRecord(value: unknown, subject: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`Invalid ${subject}: expected an object.`);
  }

  return value as Record<string, unknown>;
}

function expectContractVersion(
  record: Record<string, unknown>,
  subject: string,
): void {
  if (record.contractVersion !== COMMERCE_CONTRACT_VERSION) {
    throw new Error(
      `Invalid ${subject}: contractVersion must be ${COMMERCE_CONTRACT_VERSION}.`,
    );
  }
}

function parseCartItem(
  record: Record<string, unknown>,
  subject: string,
  minimumQuantity: number,
): CartItemV1 {
  const { productId, quantity } = record;

  if (
    typeof productId !== 'string' ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(productId)
  ) {
    throw new Error(
      `Invalid ${subject}: productId must be a product identifier.`,
    );
  }

  if (
    typeof quantity !== 'number' ||
    !Number.isInteger(quantity) ||
    quantity < minimumQuantity ||
    quantity > MAX_CART_ITEM_QUANTITY
  ) {
    throw new Error(
      `Invalid ${subject}: quantity must be a whole number from ${minimumQuantity} to ${MAX_CART_ITEM_QUANTITY}.`,
    );
  }

  return { productId, quantity };
}

export function parseCartItemAddRequestedDetail(
  value: unknown,
): CartItemAddRequestedDetailV1 {
  const subject = 'cart add request';
  const detail = expectRecord(value, subject);
  expectContractVersion(detail, subject);

  return {
    contractVersion: COMMERCE_CONTRACT_VERSION,
    ...parseCartItem(detail, subject, 1),
  };
}

export function parseCartItemUpdateRequestedDetail(
  value: unknown,
): CartItemUpdateRequestedDetailV1 {
  const subject = 'cart update request';
  const detail = expectRecord(value, subject);
  expectContractVersion(detail, subject);

  return {
    contractVersion: COMMERCE_CONTRACT_VERSION,
    ...parseCartItem(detail, subject, 0),
  };
}

export function parseCartClearRequestedDetail(
  value: unknown,
): CartClearRequestedDetailV1 {
  const subject = 'cart clear request';
  expectContractVersion(expectRecord(value, subject), subject);

  return { contractVersion: COMMERCE_CONTRACT_VERSION };
}

export function parseCartSnapshot(value: unknown): CartSnapshotV1 {
  const subject = 'cart snapshot';
  const snapshot = expectRecord(value, subject);
  expectContractVersion(snapshot, subject);

  if (!Array.isArray(snapshot.items)) {
    throw new Error(`Invalid ${subject}: items must be an array.`);
  }

  return {
    contractVersion: COMMERCE_CONTRACT_VERSION,
    items: snapshot.items.map((item) =>
      parseCartItem(expectRecord(item, subject), subject, 1),
    ),
  };
}

function createCartRequestEvent<TDetail>(
  type: string,
  detail: TDetail,
): CustomEvent<TDetail> {
  // Cross shadow DOM boundaries while allowing the shell to reject the request.
  return new CustomEvent(type, {
    detail,
    bubbles: true,
    composed: true,
    cancelable: true,
  });
}

export function createCartItemAddRequestEvent(
  item: CartItemV1,
): CustomEvent<CartItemAddRequestedDetailV1> {
  return createCartRequestEvent(
    CART_ITEM_ADD_REQUESTED,
    parseCartItemAddRequestedDetail({
      contractVersion: COMMERCE_CONTRACT_VERSION,
      ...item,
    }),
  );
}

export function createCartItemUpdateRequestEvent(
  item: CartItemV1,
): CustomEvent<CartItemUpdateRequestedDetailV1> {
  return createCartRequestEvent(
    CART_ITEM_UPDATE_REQUESTED,
    parseCartItemUpdateRequestedDetail({
      contractVersion: COMMERCE_CONTRACT_VERSION,
      ...item,
    }),
  );
}

export function createCartClearRequestEvent(): CustomEvent<CartClearRequestedDetailV1> {
  return createCartRequestEvent(CART_CLEAR_REQUESTED, {
    contractVersion: COMMERCE_CONTRACT_VERSION,
  });
}
