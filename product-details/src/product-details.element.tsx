import {
  createMicroAppNavigationRequestEvent,
  SHELL_CONTRACT_VERSION,
  type ShellContextV1,
} from '@micro-frontend-lit/micro-app-contract';
import { createCartItemAddRequestEvent } from '@micro-frontend-lit/micro-app-contract/commerce';
import { html, LitElement, type PropertyValues } from 'lit';
import { createRoot, type Root } from 'react-dom/client';

import { parseProductDetailsAppData } from './app-data';
import { MICRO_APP_ASSETS } from './micro-app-manifest';
import {
  ProductDetailsApp,
  ProductDetailsError,
} from './product-details-app';

const anonymousShellContext: ShellContextV1 = {
  contractVersion: SHELL_CONTRACT_VERSION,
  identity: { user: null },
  auth: { status: 'anonymous' },
  permissions: [],
};

const [stylesheetFileName] = MICRO_APP_ASSETS.styles;
// Resolve CSS from the remote module URL rather than the shell document URL.
const stylesheetUrl = new URL(stylesheetFileName, import.meta.url).href;

type StylesheetStatus = 'loading' | 'loaded' | 'error';

export class ProductDetailsElement extends LitElement {
  static override properties = {
    shellContext: { attribute: false },
    appData: { attribute: false },
    stylesheetStatus: { state: true },
  };

  declare shellContext: ShellContextV1;
  declare appData: unknown;

  private reactRoot?: Root;
  declare private stylesheetStatus: StylesheetStatus;

  constructor() {
    super();
    this.shellContext = anonymousShellContext;
    this.appData = undefined;
    this.stylesheetStatus = 'loading';
  }

  override connectedCallback() {
    super.connectedCallback();

    // Cached elements reconnect with loaded styles and need a fresh React root.
    if (this.stylesheetStatus === 'loaded') {
      void this.mountReactWhenReady();
    }
  }

  override disconnectedCallback() {
    // Unmount React effects while the cached custom element is disconnected.
    this.reactRoot?.unmount();
    this.reactRoot = undefined;
    super.disconnectedCallback();
  }

  protected override render() {
    // Load CSS inside the shadow root before mounting React to avoid unstyled content.
    return html`
      <link
        rel="stylesheet"
        href=${stylesheetUrl}
        @load=${this.handleStylesLoaded}
        @error=${this.handleStylesError}
      />
      <div id="product-details-root"></div>
      ${this.stylesheetStatus === 'error'
        ? html`<p role="alert">Unable to load the product details styles.</p>`
        : null}
    `;
  }

  protected override updated(changedProperties: PropertyValues<this>) {
    // Forward host-provided property changes into the existing React tree.
    if (
      changedProperties.has('shellContext') ||
      changedProperties.has('appData')
    ) {
      this.renderReactApp();
    }
  }

  private async mountReactWhenReady() {
    // Wait for Lit to create the shadow-root container before React attaches to it.
    await this.updateComplete;

    if (!this.isConnected || this.reactRoot) {
      return;
    }

    const container = this.renderRoot.querySelector('#product-details-root');

    if (!(container instanceof HTMLElement)) {
      throw new Error('Unable to find the React mount point.');
    }

    this.reactRoot = createRoot(container);
    this.renderReactApp();
  }

  private handleStylesLoaded() {
    this.stylesheetStatus = 'loaded';
    void this.mountReactWhenReady();
  }

  private handleStylesError() {
    this.stylesheetStatus = 'error';
  }

  private renderReactApp() {
    if (!this.reactRoot) {
      return;
    }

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
