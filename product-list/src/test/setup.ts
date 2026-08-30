import { act } from 'react';
import { afterEach } from 'vitest';

const testGlobal = globalThis as typeof globalThis & {
  IS_REACT_ACT_ENVIRONMENT: boolean;
};

testGlobal.IS_REACT_ACT_ENVIRONMENT = true;

afterEach(async () => {
  await act(async () => {
    document.body.replaceChildren();
  });
});
