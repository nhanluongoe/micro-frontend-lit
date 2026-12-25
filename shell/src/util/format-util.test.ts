import { describe, expect, it } from 'vitest';

import { formatDuration, formatValue } from './format-util';

describe('inspector formatting', () => {
  it('writes any value a micro-app might send on one short line', () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    expect(formatValue({ productId: 'a-1', quantity: 2 })).toBe(
      '{ "productId": "a-1", "quantity": 2 }',
    );
    expect(formatValue(undefined)).toBe('undefined');
    expect(formatValue(circular)).toBe('[object Object]');
    expect(formatValue('x'.repeat(1_000)).length).toBeLessThan(250);
  });

  it('does not report very short steps as taking no time', () => {
    expect(formatDuration(0.2)).toBe('<1 ms');
    expect(formatDuration(12.6)).toBe('13 ms');
  });
});
