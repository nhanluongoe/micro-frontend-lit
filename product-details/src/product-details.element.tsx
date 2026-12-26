import {
  ANONYMOUS_SHELL_CONTEXT,
  createMicroAppNavigationRequestEvent,
  type ShellContextV1,
} from '@micro-frontend-lit/micro-app-contract';
import { createCartItemAddRequestEvent } from '@micro-frontend-lit/micro-app-contract/commerce';
import { html, LitElement, unsafeCSS } from 'lit';
import { createRoot, type Root } from 'react-dom/client';

import { parseProductDetailsAppData } from './app-data';
import styles from './main.css?inline';
import {
  ProductDetailsApp,
  ProductDetailsError,
} from './product-details-app';

/** Lit provides the custom element. React draws everything inside it. */
export class ProductDetailsElement extends LitElement {
  static override styles = unsafeCSS(styles);
  static override properties = {
    shellContext: { attribute: false },
    appData: { attribute: false },
  };

  /** Both set by the shell. */
  declare shellContext: ShellContextV1;
  declare appData: unknown;

  private reactRoot?: Root;

  constructor() {
    super();
    this.shellContext = ANONYMOUS_SHELL_CONTEXT;
  }

  override connectedCallback() {
    super.connectedCallback();
    // The shell reattaches the same element on a return visit, so draw again.
    this.requestUpdate();
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.reactRoot?.unmount();
    this.reactRoot = undefined;
  }

  protected override render() {
    return html`<div id="react-root"></div>`;
  }

  /** Runs after each property change, and passes the new values on to React. */
  protected override updated() {
    if (!this.isConnected) {
      return;
    }

    this.reactRoot ??= createRoot(this.renderRoot.querySelector('#react-root')!);

    try {
      const { productId } = parseProductDetailsAppData(this.appData);
      this.reactRoot.render(
        <ProductDetailsApp
          productId={productId}
          shellContext={this.shellContext}
          onBack={() => this.requestProductListNavigation()}
          onAddToCart={(id) => this.requestCartItemAdd(id)}
        />,
      );
    } catch (error) {
      this.reactRoot.render(
        <ProductDetailsError
          message={error instanceof Error ? error.message : String(error)}
          onBack={() => this.requestProductListNavigation()}
        />,
      );
    }
  }

  private requestProductListNavigation() {
    this.dispatchEvent(createMicroAppNavigationRequestEvent('/products'));
  }

  private requestCartItemAdd(productId: string): boolean {
    // The shell cancels the event to reject it, which makes dispatchEvent return false.
    return this.dispatchEvent(
      createCartItemAddRequestEvent({ productId, quantity: 1 }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'product-details': ProductDetailsElement;
  }
}
