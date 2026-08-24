import { html, LitElement, type PropertyValues } from 'lit';
import { createRoot, type Root } from 'react-dom/client';

import {
  PROFILE_UPDATE_REQUESTED,
  type ProfileContext,
  type ProfileUpdateRequestedDetail,
  type ProfileUpdateState,
} from './contract';
import { MICRO_APP_ASSETS } from './micro-app-manifest';
import { ProfileApp } from './profile-app';

const anonymousContext: ProfileContext = {
  user: null,
  auth: { status: 'anonymous' },
  permissions: [],
};

const idleUpdateState: ProfileUpdateState = { status: 'idle' };
const [stylesheetFileName] = MICRO_APP_ASSETS.styles;
const stylesheetUrl = new URL(stylesheetFileName, import.meta.url).href;

type StylesheetStatus = 'loading' | 'loaded' | 'error';

export class MyProfileElement extends LitElement {
  static override properties = {
    context: { attribute: false },
    updateState: { attribute: false },
    stylesheetStatus: { state: true },
  };

  declare context: ProfileContext;
  declare updateState: ProfileUpdateState;

  private reactRoot?: Root;
  declare private stylesheetStatus: StylesheetStatus;

  constructor() {
    super();
    this.context = anonymousContext;
    this.updateState = idleUpdateState;
    this.stylesheetStatus = 'loading';
  }

  override connectedCallback() {
    super.connectedCallback();

    if (this.stylesheetStatus === 'loaded') {
      void this.mountReactWhenReady();
    }
  }

  override disconnectedCallback() {
    this.reactRoot?.unmount();
    this.reactRoot = undefined;
    super.disconnectedCallback();
  }

  protected override render() {
    return html`
      <link
        rel="stylesheet"
        href=${stylesheetUrl}
        @load=${this.handleStylesLoaded}
        @error=${this.handleStylesError}
      />
      <div id="my-profile-root"></div>
      ${this.stylesheetStatus === 'error'
        ? html`<p role="alert">Unable to load the profile styles.</p>`
        : null}
    `;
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

  private handleStylesLoaded() {
    this.stylesheetStatus = 'loaded';
    void this.mountReactWhenReady();
  }

  private handleStylesError() {
    this.stylesheetStatus = 'error';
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
