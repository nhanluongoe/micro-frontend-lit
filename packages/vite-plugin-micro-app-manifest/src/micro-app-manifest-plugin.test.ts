import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { build, createServer, type InlineConfig } from 'vite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { microAppPlugin, type MicroAppOptions } from './micro-app-manifest-plugin';

const options: MicroAppOptions = {
  id: 'example-app',
  version: '1.2.3',
  builtWith: ['Lit'],
  requests: ['micro-app-navigation-requested'],
};

describe('microAppPlugin', () => {
  let root: string;
  let config: InlineConfig;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'micro-app-plugin-'));
    await mkdir(join(root, 'src'));
    await writeFile(
      join(root, 'src/main.ts'),
      'console.log(process.env.NODE_ENV);',
    );
    config = {
      root,
      configFile: false,
      logLevel: 'silent',
      plugins: [microAppPlugin(options)],
    };
  });

  afterEach(() => rm(root, { recursive: true }));

  it('serves a manifest that points at the source, to the shell only', async () => {
    const server = await createServer({ ...config, server: { port: 5199 } });

    try {
      await server.listen();
      const response = await fetch(
        'http://127.0.0.1:5199/micro-app-manifest.json',
        { headers: { Origin: 'http://127.0.0.1:5174' } },
      );

      expect(await response.json()).toMatchObject({
        id: 'example-app',
        element: 'example-app',
        version: '1.2.3',
        entry: './src/main.ts',
      });
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
        'http://127.0.0.1:5174',
      );
    } finally {
      await server.close();
    }
  });

  it('builds one module, with a manifest that points at it', async () => {
    await build(config);

    const manifest = await readFile(
      join(root, 'dist/micro-app-manifest.json'),
      'utf8',
    );
    expect(JSON.parse(manifest)).toMatchObject({ entry: './main.js' });

    // Browsers have no "process", so the build has to fill this in.
    const bundle = await readFile(join(root, 'dist/main.js'), 'utf8');
    expect(bundle).toContain('console.log');
    expect(bundle).not.toContain('process.env');
  });

  it('rejects an invalid manifest immediately', () => {
    expect(() => microAppPlugin({ ...options, id: 'nohyphen' })).toThrow(
      'valid custom-element name',
    );
  });
});
