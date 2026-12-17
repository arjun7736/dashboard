import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';

const require = createRequire(import.meta.url);
const cli = require.resolve('next/dist/bin/next');
const mode = process.argv[2];
const hostname = process.env.HOST || '127.0.0.1';
const configuredPort = process.env.PORT;
const preferredPort = 8000;

function portInUse(port) {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', error => error.code === 'EADDRINUSE' ? resolve(true) : reject(error));
    probe.listen(port, hostname, () => probe.close(error => error ? reject(error) : resolve(false)));
  });
}

function next(args, watchForCollision = false) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, ...args], { stdio: ['inherit', 'inherit', 'pipe'] });
    let collision = false;
    const interrupt = () => child.kill('SIGINT');
    const terminate = () => child.kill('SIGTERM');
    process.once('SIGINT', interrupt);
    process.once('SIGTERM', terminate);
    child.stderr.on('data', chunk => {
      if (watchForCollision && chunk.toString().includes('EADDRINUSE')) collision = true;
      else process.stderr.write(chunk);
    });
    child.once('error', reject);
    child.once('close', (code, signal) => {
      process.removeListener('SIGINT', interrupt);
      process.removeListener('SIGTERM', terminate);
      resolve({ code: code ?? (signal === 'SIGINT' || signal === 'SIGTERM' ? 0 : 1), collision });
    });
  });
}

try {
  if (mode === 'start' && !existsSync('.next/BUILD_ID')) {
    const build = await next(['build']);
    if (build.code) process.exit(build.code);
  }
  const autoPort = configuredPort === undefined;
  const occupied = autoPort && await portInUse(preferredPort);
  const start = port => [mode, '--hostname', hostname, '--port', String(port)];
  const availablePort = () => {
    console.warn(`Port ${preferredPort} is in use. Starting Relay on an available port.`);
    return next(start(0));
  };
  let result = occupied ? await availablePort() : await next(start(configuredPort ?? preferredPort), autoPort);
  if (result.collision) result = await availablePort();
  process.exitCode = result.code;
} catch (error) {
  console.error(`Unable to start Relay. ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
