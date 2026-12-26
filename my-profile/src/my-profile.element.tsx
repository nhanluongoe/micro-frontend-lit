import {
  ANONYMOUS_SHELL_CONTEXT,
  type ShellContextV1,
} from '@micro-frontend-lit/micro-app-contract';
import { html, LitElement, unsafeCSS } from 'lit';
import { createRoot, type Root } from 'react-dom/client';

import styles from './main.css?inline';
import { ProfileApp } from './profile-app';

/** Lit provides the custom element. React draws everything inside it. */
export class MyProfileElement extends LitElement {
  static override styles = unsafeCSS(styles);
  static override properties = {
    shellContext: { attribute: false },
  };

  /** Set by the shell. */
  declare shellContext: ShellContextV1;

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
    this.reactRoot.render(<ProfileApp shellContext={this.shellContext} />);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'my-profile': MyProfileElement;
  }
}
