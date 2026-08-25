import { act } from 'react';
import { describe, expect, it } from 'vitest';
import {
  SHELL_CONTRACT_VERSION,
  type ShellContextV1,
} from '@micro-frontend-lit/micro-app-contract';

import './main';

function createShellContext(
  overrides: Partial<ShellContextV1> = {},
): ShellContextV1 {
  return {
    contractVersion: SHELL_CONTRACT_VERSION,
    identity: {
      user: {
        id: 'user-123',
        name: 'Jane Doe',
        email: 'jane@example.com',
      },
    },
    auth: { status: 'authenticated' },
    permissions: ['profile:read'],
    ...overrides,
  };
}

async function mountProfile(
  shellContext = createShellContext(),
  stylesheetOutcome: 'load' | 'error' = 'load',
) {
  const element = document.createElement('my-profile');
  element.shellContext = shellContext;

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

describe('<my-profile>', () => {
  it('renders shell-provided user data as read-only profile details', async () => {
    const element = await mountProfile();
    const details = shadowQuery<HTMLElement>(element, '.profile-details');

    expect(details.textContent).toContain('Jane Doe');
    expect(details.textContent).toContain('jane@example.com');
    expect(element.shadowRoot?.querySelector('form')).toBeNull();
    expect(element.shadowRoot?.querySelector('button')).toBeNull();
  });

  it('renders new shell context supplied by the shell', async () => {
    const element = await mountProfile();

    await act(async () => {
      element.shellContext = createShellContext({
        identity: {
          user: {
            id: 'user-123',
            name: 'Jane Smith',
            email: 'jane.smith@example.com',
          },
        },
      });
      await element.updateComplete;
    });

    expect(element.shadowRoot?.textContent).toContain('Jane Smith');
    expect(element.shadowRoot?.textContent).toContain('jane.smith@example.com');
  });

  it('renders the signed-out state supplied by the shell', async () => {
    const element = await mountProfile(
      createShellContext({
        identity: { user: null },
        auth: { status: 'anonymous' },
        permissions: [],
      }),
    );

    expect(element.shadowRoot?.textContent).toContain(
      'Please sign in to view your profile.',
    );
  });

  it('reports a stylesheet loading failure without mounting React', async () => {
    const element = await mountProfile(createShellContext(), 'error');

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

    expect(element.shadowRoot?.textContent).toContain('Jane Doe');
  });
});
