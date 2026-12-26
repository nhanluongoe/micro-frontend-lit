import {
  createComponent,
  Injector,
  type ApplicationRef,
  type ComponentRef,
} from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import {
  SHELL_CONTRACT_VERSION,
  type ShellContextV1,
  type ShellMicroAppElementV1,
} from '@micro-frontend-lit/micro-app-contract';
import { html, LitElement } from 'lit';

import { CheckoutComponent } from './checkout.component';
import { MICRO_APP_HOST } from './micro-app-host';

const anonymousShellContext: ShellContextV1 = {
  contractVersion: SHELL_CONTRACT_VERSION,
  identity: { user: null },
  auth: { status: 'anonymous' },
  permissions: [],
};

let application: Promise<ApplicationRef> | undefined;

function getApplication(): Promise<ApplicationRef> {
  // Bootstrapping is asynchronous, so keep one application for every mount.
  application ??= createApplication();
  return application;
}

/**
 * Lit provides the element and Angular draws inside it. `@angular/elements` is
 * not used: it would give this element a second shadow root on every mount.
 */
export class OrderCheckoutElement
  extends LitElement
  implements ShellMicroAppElementV1
{
  static override properties = {
    shellContext: { attribute: false },
    appData: { attribute: false },
  };

  declare shellContext: ShellContextV1;
  declare appData: unknown;

  private component?: ComponentRef<CheckoutComponent>;

  constructor() {
    super();
    this.shellContext = anonymousShellContext;
    this.appData = undefined;
  }

  override connectedCallback() {
    super.connectedCallback();
    void this.mountAngularWhenReady();
  }

  override disconnectedCallback() {
    // Destroy the component while the cached custom element is disconnected.
    this.component?.destroy();
    this.component = undefined;
    this.renderRoot.querySelector('#order-checkout-root')?.replaceChildren();
    super.disconnectedCallback();
  }

  protected override render() {
    return html`<div id="order-checkout-root"></div>`;
  }

  protected override updated() {
    // Forward host-provided property changes into the Angular component.
    this.setComponentInputs();
  }

  private async mountAngularWhenReady() {
    const applicationRef = await getApplication();
    // Wait for Lit to create the shadow-root container before Angular uses it.
    await this.updateComplete;

    // The shell may have detached or reattached the element during the wait.
    if (!this.isConnected || this.component) {
      return;
    }

    const root = this.renderRoot.querySelector('#order-checkout-root');

    if (!(root instanceof HTMLElement)) {
      throw new Error('Unable to find the Angular mount point.');
    }

    // Each mount gets a new container, because Angular attaches a shadow root
    // to it and Lit keeps the outer one when the element is reattached.
    const container = document.createElement('div');
    root.replaceChildren(container);

    this.component = createComponent(CheckoutComponent, {
      environmentInjector: applicationRef.injector,
      hostElement: container,
      elementInjector: Injector.create({
        providers: [{ provide: MICRO_APP_HOST, useValue: this }],
      }),
    });
    this.setComponentInputs();
    applicationRef.attachView(this.component.hostView);
  }

  private setComponentInputs() {
    this.component?.setInput('shellContext', this.shellContext);
    this.component?.setInput('appData', this.appData);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'order-checkout': OrderCheckoutElement;
  }
}
