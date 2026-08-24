import { css, html, LitElement, type PropertyValues } from 'lit';
import { createRoot, type Root } from 'react-dom/client';

import {
  PROFILE_UPDATE_REQUESTED,
  type ProfileContext,
  type ProfileUpdateRequestedDetail,
  type ProfileUpdateState,
} from './contract';
import { ProfileApp } from './profile-app';

const anonymousContext: ProfileContext = {
  user: null,
  auth: { status: 'anonymous' },
  permissions: [],
};

const idleUpdateState: ProfileUpdateState = { status: 'idle' };

export class MyProfileElement extends LitElement {
  static override properties = {
    context: { attribute: false },
    updateState: { attribute: false },
  };

  static override styles = css`
    :host {
      display: block;
      color: #172033;
      font-family:
        Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
        "Segoe UI", sans-serif;
    }

    .profile-card {
      max-width: 28rem;
      padding: 1.5rem;
      border: 1px solid #dbe1ea;
      border-radius: 0.75rem;
      background: #ffffff;
      box-shadow: 0 0.5rem 1.5rem rgb(23 32 51 / 8%);
    }

    h1 {
      margin: 0 0 1.25rem;
      font-size: 1.5rem;
    }

    form {
      display: grid;
      gap: 0.625rem;
    }

    label {
      margin-top: 0.375rem;
      font-size: 0.875rem;
      font-weight: 600;
    }

    input,
    button {
      box-sizing: border-box;
      width: 100%;
      min-height: 2.625rem;
      border-radius: 0.5rem;
      font: inherit;
    }

    input {
      border: 1px solid #aeb8c8;
      padding: 0.625rem 0.75rem;
    }

    input:focus-visible {
      outline: 3px solid rgb(37 99 235 / 25%);
      border-color: #2563eb;
    }

    input:read-only,
    input:disabled {
      background: #f3f5f8;
      color: #5d6675;
    }

    button {
      margin-top: 0.75rem;
      border: 0;
      padding: 0.625rem 1rem;
      background: #2563eb;
      color: #ffffff;
      cursor: pointer;
      font-weight: 700;
    }

    button:disabled {
      background: #aeb8c8;
      cursor: not-allowed;
    }

    .notice {
      margin: 0.5rem 0 0;
      color: #5d6675;
      font-size: 0.875rem;
    }

    .error {
      margin: 0.5rem 0 0;
      color: #b42318;
      font-size: 0.875rem;
      font-weight: 600;
    }
  `;

  declare context: ProfileContext;
  declare updateState: ProfileUpdateState;

  private reactRoot?: Root;

  constructor() {
    super();
    this.context = anonymousContext;
    this.updateState = idleUpdateState;
  }

  override connectedCallback() {
    super.connectedCallback();
    void this.mountReactWhenReady();
  }

  override disconnectedCallback() {
    this.reactRoot?.unmount();
    this.reactRoot = undefined;
    super.disconnectedCallback();
  }

  protected override render() {
    return html`<div id="my-profile-root"></div>`;
  }

  protected override updated(changedProperties: PropertyValues<this>) {
    if (
      changedProperties.has('context') ||
      changedProperties.has('updateState')
    ) {
      this.renderReactApp();
    }
  }

  private async mountReactWhenReady() {
    await this.updateComplete;

    if (!this.isConnected || this.reactRoot) {
      return;
    }

    const container = this.renderRoot.querySelector('#my-profile-root');

    if (!(container instanceof HTMLElement)) {
      throw new Error('Unable to find the React mount point.');
    }

    this.reactRoot = createRoot(container);
    this.renderReactApp();
  }

  private renderReactApp() {
    this.reactRoot?.render(
      <ProfileApp
        context={this.context}
        updateState={this.updateState}
        onUpdateRequested={(name) => this.requestProfileUpdate(name)}
      />,
    );
  }

  private requestProfileUpdate(name: string) {
    if (!this.context.user) {
      return;
    }

    const detail: ProfileUpdateRequestedDetail = {
      userId: this.context.user.id,
      changes: { name },
    };

    this.dispatchEvent(
      new CustomEvent<ProfileUpdateRequestedDetail>(PROFILE_UPDATE_REQUESTED, {
        detail,
        bubbles: true,
        composed: true,
      }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'my-profile': MyProfileElement;
  }

  interface GlobalEventHandlersEventMap {
    'profile-update-requested': CustomEvent<ProfileUpdateRequestedDetail>;
  }
}
