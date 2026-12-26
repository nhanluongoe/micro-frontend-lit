import { createMicroAppNavigationRequestEvent } from '@micro-frontend-lit/micro-app-contract';
import { html, LitElement, unsafeCSS } from 'lit';
import { createRoot, type Root } from 'react-dom/client';

import styles from './main.css?inline';
import { ProductListApp } from './product-list-app';

/**
 * Lit provides the custom element. React draws everything inside it.
 *
 * This app shows the same thing to everyone, so it declares none of the
 * properties the shell sets.
 */
export class ProductListElement extends LitElement {
  static override styles = unsafeCSS(styles);

  private reactRoot?: Root;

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

  protected override updated() {
    if (!this.isConnected) {
      return;
    }

    this.reactRoot ??= createRoot(this.renderRoot.querySelector('#react-root')!);
    this.reactRoot.render(
      <ProductListApp
        onProductSelected={(productId) => this.requestNavigation(productId)}
      />,
    );
  }

  private requestNavigation(productId: string) {
    this.dispatchEvent(
      createMicroAppNavigationRequestEvent(
        `/products/${encodeURIComponent(productId)}`,
      ),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'product-list': ProductListElement;
  }
}
