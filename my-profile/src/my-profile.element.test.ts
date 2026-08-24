import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';

import {
  PROFILE_UPDATE_REQUESTED,
  type ProfileContext,
  type ProfileUpdateRequestedDetail,
  type ProfileUpdateState,
} from './contract';
import './main';

function createContext(overrides: Partial<ProfileContext> = {}): ProfileContext {
  return {
    user: {
      id: 'user-123',
      name: 'Jane Doe',
      email: 'jane@example.com',
    },
    auth: { status: 'authenticated' },
    permissions: ['profile:read', 'profile:update'],
    ...overrides,
  };
}

async function mountProfile(
  context = createContext(),
  updateState: ProfileUpdateState = { status: 'idle' },
  stylesheetOutcome: 'load' | 'error' = 'load',
) {
  const element = document.createElement('my-profile');
  element.context = context;
  element.updateState = updateState;

  await act(async () => {
    document.body.append(element);
    await element.updateComplete;

    const stylesheet = shadowQuery<HTMLLinkElement>(
      element,
      'link[rel="stylesheet"]',
    );
    stylesheet.dispatchEvent(new Event(stylesheetOutcome));

    await element.updateComplete;
    await Promise.resolve();
  });

  return element;
}

async function setUpdateState(
  element: HTMLElementTagNameMap['my-profile'],
  updateState: ProfileUpdateState,
) {
  await act(async () => {
    element.updateState = updateState;
    await element.updateComplete;
  });
}

function shadowQuery<T extends Element>(
  element: HTMLElementTagNameMap['my-profile'],
  selector: string,
) {
  const match = element.shadowRoot?.querySelector<T>(selector);

  if (!match) {
    throw new Error(`Expected to find "${selector}" in the shadow root.`);
  }

  return match;
}

function changeInput(input: HTMLInputElement, value: string) {
  const valueSetter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set;

  if (!valueSetter) {
    throw new Error('Unable to find the native input value setter.');
  }

  valueSetter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
}

describe('<my-profile>', () => {
  it('renders shell-provided user data and emits an update intent', async () => {
    const element = await mountProfile();
    const receivedEvents: CustomEvent<ProfileUpdateRequestedDetail>[] = [];
    const listener = vi.fn((event: Event) => {
      receivedEvents.push(
        event as CustomEvent<ProfileUpdateRequestedDetail>,
      );
    });
    document.addEventListener(PROFILE_UPDATE_REQUESTED, listener);

    const nameInput = shadowQuery<HTMLInputElement>(element, '#profile-name');
    const form = shadowQuery<HTMLFormElement>(element, 'form');

    expect(nameInput.value).toBe('Jane Doe');
    expect(shadowQuery<HTMLInputElement>(element, '#profile-email').value).toBe(
      'jane@example.com',
    );

    await act(async () => {
      changeInput(nameInput, 'Jane Smith');
    });

    await act(async () => {
      form.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });

    expect(listener).toHaveBeenCalledOnce();
    expect(receivedEvents[0].detail).toEqual({
      userId: 'user-123',
      changes: { name: 'Jane Smith' },
    });
    expect(receivedEvents[0].bubbles).toBe(true);
    expect(receivedEvents[0].composed).toBe(true);

    document.removeEventListener(PROFILE_UPDATE_REQUESTED, listener);
  });

  it('reflects pending and failed updates while preserving the draft', async () => {
    const element = await mountProfile();
    const nameInput = shadowQuery<HTMLInputElement>(element, '#profile-name');

    await act(async () => {
      changeInput(nameInput, 'Jane Retry');
    });

    await setUpdateState(element, { status: 'pending' });

    expect(nameInput.disabled).toBe(true);
    expect(shadowQuery<HTMLButtonElement>(element, 'button').textContent).toBe(
      'Saving…',
    );

    await setUpdateState(element, {
      status: 'error',
      error: 'The profile service is unavailable.',
    });

    expect(nameInput.disabled).toBe(false);
    expect(nameInput.value).toBe('Jane Retry');
    expect(shadowQuery<HTMLElement>(element, '[role="alert"]').textContent).toBe(
      'The profile service is unavailable.',
    );
    expect(shadowQuery<HTMLButtonElement>(element, 'button').disabled).toBe(
      false,
    );
  });

  it('disables editing when the shell does not grant update permission', async () => {
    const element = await mountProfile(
      createContext({ permissions: ['profile:read'] }),
    );

    expect(
      shadowQuery<HTMLInputElement>(element, '#profile-name').disabled,
    ).toBe(true);
    expect(shadowQuery<HTMLElement>(element, '.notice').textContent).toContain(
      'do not have permission',
    );
  });

  it('renders the signed-out state supplied by the shell', async () => {
    const element = await mountProfile(
      createContext({
        user: null,
        auth: { status: 'anonymous' },
        permissions: [],
      }),
    );

    expect(element.shadowRoot?.textContent).toContain(
      'Please sign in to view your profile.',
    );
    expect(element.shadowRoot?.querySelector('form')).toBeNull();
  });

  it('reports a stylesheet loading failure without mounting React', async () => {
    const element = await mountProfile(
      createContext(),
      { status: 'idle' },
      'error',
    );

    expect(shadowQuery<HTMLElement>(element, '[role="alert"]').textContent).toBe(
      'Unable to load the profile styles.',
    );
    expect(
      element.shadowRoot?.querySelector('#my-profile-root')?.textContent,
    ).toBe('');
  });

  it('mounts React again when the custom element is reconnected', async () => {
    const element = await mountProfile();

    await act(async () => {
      element.remove();
    });

    expect(
      element.shadowRoot?.querySelector('#my-profile-root')?.textContent,
    ).toBe('');

    await act(async () => {
      document.body.append(element);
      await element.updateComplete;
      await Promise.resolve();
    });

    expect(shadowQuery<HTMLInputElement>(element, '#profile-name').value).toBe(
      'Jane Doe',
    );
  });
});
