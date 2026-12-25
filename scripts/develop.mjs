import { spawn } from 'node:child_process';

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const services = [
  { name: 'my-profile', directory: 'my-profile', url: 'http://127.0.0.1:5173' },
  { name: 'product-list', directory: 'product-list', url: 'http://127.0.0.1:5175' },
  { name: 'product-details', directory: 'product-details', url: 'http://127.0.0.1:5176' },
  { name: 'shopping-cart', directory: 'shopping-cart', url: 'http://127.0.0.1:5177' },
  { name: 'order-checkout', directory: 'order-checkout', url: 'http://127.0.0.1:5178' },
  { name: 'shell', directory: 'shell', url: 'http://127.0.0.1:5174' },
];

const children = new Set();
let exitCode = 0;
let shuttingDown = false;

function stopChild(child, signal) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) {
    return;
  }

  if (process.platform === 'win32') {
    child.kill(signal);
    return;
  }

  try {
    // A negative PID signals the detached process group, including npm's descendants.
    process.kill(-child.pid, signal);
  } catch (error) {
    if (error.code !== 'ESRCH') {
      throw error;
    }
  }
}

function shutdown(signal = 'SIGTERM', requestedExitCode = exitCode) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  exitCode = requestedExitCode;

  for (const child of children) {
    stopChild(child, signal);
  }

  // Give services a graceful shutdown window before forcing remaining processes to stop.
  const forceStopTimer = setTimeout(() => {
    for (const child of children) {
      stopChild(child, 'SIGKILL');
    }
  }, 5_000);
  forceStopTimer.unref();
}

for (const service of services) {
  console.log(`[develop] Starting ${service.name} at ${service.url}`);

  const child = spawn(npmCommand, ['run', 'dev'], {
    cwd: new URL(`../${service.directory}/`, import.meta.url),
    detached: process.platform !== 'win32',
    stdio: 'inherit',
  });

  children.add(child);

  child.on('error', (error) => {
    console.error(`[develop] Failed to start ${service.name}:`, error.message);
    shutdown('SIGTERM', 1);
  });

  child.on('close', (code, signal) => {
    children.delete(child);

    if (!shuttingDown) {
      const reason = signal ? `signal ${signal}` : `exit code ${code}`;
      console.error(`[develop] ${service.name} stopped with ${reason}.`);
      shutdown('SIGTERM', code || 1);
    }

    if (children.size === 0) {
      process.exit(exitCode);
    }
  });
}

process.once('SIGINT', () => shutdown('SIGINT', 130));
process.once('SIGTERM', () => shutdown('SIGTERM', 143));

console.log('[develop] All services started. Open http://127.0.0.1:5174');
