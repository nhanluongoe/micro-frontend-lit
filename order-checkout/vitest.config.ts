import angular from '@analogjs/vite-plugin-angular';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    mainFields: ['module'],
  },
  // Compile ahead of time, as the build does, instead of the JIT default for tests.
  plugins: [angular({ tsconfig: 'tsconfig.json', jit: false })],
  test: {
    environment: 'jsdom',
    css: true,
    // Let the plugin finish compiling Angular's own packages, which ship half compiled.
    server: { deps: { inline: [/@angular/u] } },
  },
});
