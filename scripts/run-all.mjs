// Runs one npm command in every folder, such as `node scripts/run-all.mjs test`.
import { spawn } from 'node:child_process';

const AT_ONCE = 4;
const folders = [
  'packages/micro-app-loader',
  'packages/vite-plugin-micro-app-manifest',
  'shell',
  'product-list',
  'product-details',
  'shopping-cart',
  'order-checkout',
  'my-profile',
];
const npmArguments = process.argv.slice(2);
const waiting = [...folders];
const failed = [];

function runIn(folder) {
  return new Promise((resolve) => {
    const child = spawn('npm', npmArguments, {
      cwd: new URL(`../${folder}/`, import.meta.url),
      // On Windows, npm is a script that only a shell can start.
      shell: process.platform === 'win32',
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', (error) => (output += error.message));

    // Print each folder's output in one piece, so that they do not mix.
    child.on('close', (code) => {
      console.log(`\n[${folder}] npm ${npmArguments.join(' ')}\n${output}`);

      if (code !== 0) {
        failed.push(folder);
      }

      resolve();
    });
  });
}

async function takeNext() {
  while (waiting.length > 0) {
    await runIn(waiting.shift());
  }
}

await Promise.all(Array.from({ length: AT_ONCE }, takeNext));

if (failed.length > 0) {
  console.error(`Failed in: ${failed.join(', ')}`);
  process.exitCode = 1;
}
