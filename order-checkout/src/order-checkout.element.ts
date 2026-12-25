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
 * Written by hand instead of with `@angular/elements`. That package reuses this
 * element as the component's host, and an element can only be given a shadow
 * root once, so it would fail when the shell reattaches its cached element.
 */
export class OrderCheckoutElement
  extends HTMLElement
  implements ShellMicroAppElementV1
{
  private currentShellContext = anonymousShellContext;
  private currentAppData: unknown;
  private component?: ComponentRef<CheckoutComponent>;

  get shellContext(): ShellContextV1 {
    return this.currentShellContext;
  }

  set shellContext(value: ShellContextV1) {
    this.currentShellContext = value;
    this.component?.setInput('shellContext', value);
  }

  get appData(): unknown {
    return this.currentAppData;
  }

  set appData(value: unknown) {
    this.currentAppData = value;
    this.component?.setInput('appData', value);
  }

  async connectedCallback(): Promise<void> {
    const applicationRef = await getApplication();

    // The shell may have detached or reattached the element during the wait.
    if (!this.isConnected || this.component) {
      return;
    }

    // Each mount gets a new container, and so a new shadow root.
    const container = document.createElement('div');
    this.replaceChildren(container);

    this.component = createComponent(CheckoutComponent, {
      environmentInjector: applicationRef.injector,
      hostElement: container,
      elementInjector: Injector.create({
        providers: [{ provide: MICRO_APP_HOST, useValue: this }],
      }),
    });
    this.component.setInput('shellContext', this.currentShellContext);
    this.component.setInput('appData', this.currentAppData);
    applicationRef.attachView(this.component.hostView);
  }

  disconnectedCallback(): void {
    this.component?.destroy();
    this.component = undefined;
    this.replaceChildren();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'order-checkout': OrderCheckoutElement;
  }
}
