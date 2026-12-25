import type { MicroAppManifestV1 } from '@micro-frontend-lit/micro-app-contract';
import { describe, expect, it } from 'vitest';

import { createFrameworkIcon } from './framework-icon';

const iconFor = (builtWith?: string[]) =>
  createFrameworkIcon({ builtWith } as MicroAppManifestV1);

describe('createFrameworkIcon', () => {
  it('draws a different icon for React, Vue and Angular', () => {
    const icons = [['Lit', 'React'], ['Vue'], ['Angular']].map(iconFor);

    expect(icons.map((icon) => icon?.localName)).toEqual(['svg', 'svg', 'svg']);
    expect(new Set(icons.map((icon) => icon?.innerHTML)).size).toBe(3);
  });

  it('draws nothing for other frameworks or none', () => {
    expect(iconFor(['Svelte'])).toBeUndefined();
    expect(iconFor()).toBeUndefined();
  });
});
