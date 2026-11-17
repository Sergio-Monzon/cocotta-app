// The static server of `pnpm test:stories` (e2e/support/static-server.ts). It runs in this Vitest
// project, with the other checks behind the quality gates, because `pnpm test` runs it fast and with
// no browser: the e2e package only has Playwright, which needs a Storybook build or Compose.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer as createTcpServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { Readable } from 'node:stream';
import { clearTimeout, setTimeout } from 'node:timers';
import { URL } from 'node:url';
import { TextDecoder } from 'node:util';

import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';

import { createStaticServer, fileFor } from '../../e2e/support/static-server.ts';

const SCRIPT = join(import.meta.dirname, '..', '..', 'e2e', 'support', 'static-server.ts');

// A folder to serve, with a secret next to it and one in a sibling folder whose name starts with
// the same text, the case that a plain prefix check would let through.
const base = mkdtempSync(join(tmpdir(), 'static-server-'));
const root = join(base, 'storybook-static');
const sibling = `${root}-sibling`;
mkdirSync(join(root, 'assets'), { recursive: true });
mkdirSync(join(root, 'empty'));
mkdirSync(sibling);
writeFileSync(join(root, 'index.html'), '<p>index</p>');
writeFileSync(join(root, 'iframe.html'), '<p>iframe</p>');
writeFileSync(join(root, 'assets', 'app.js'), 'export {};');
writeFileSync(join(base, 'secret.txt'), 'secret');
writeFileSync(join(sibling, 'secret.txt'), 'secret');

afterAll(() => {
  rmSync(base, { recursive: true, force: true });
});

/** Runs the script as Playwright does, and stops it if it does not end on its own. */
function runScript(...args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', timeout: 10_000 });
}

/**
 * The address that the script prints once it listens, the sign that it is ready. Fails if the
 * script ends first, and after `deadline` milliseconds if it never says it.
 */
function listeningAddress(child, deadline = 10_000) {
  return new Promise((resolve, reject) => {
    let stdout = '';
    const timer = setTimeout(() => {
      reject(new Error(`The script never said where it listens: ${JSON.stringify(stdout)}`));
    }, deadline);
    child.stdout.setEncoding('utf8').on('data', (text) => {
      stdout += text;
      const found = /^Listening on (http:\/\/127\.0\.0\.1:\d+)$/m.exec(stdout);
      if (found === null) return;
      clearTimeout(timer);
      resolve(found[1]);
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`The script ended with ${String(code)}`));
    });
  });
}

describe('fileFor', () => {
  it('finds a file of the folder, without the query', () => {
    expect(fileFor(root, '/iframe.html?id=atoms-link--default')).toBe(join(root, 'iframe.html'));
    expect(fileFor(root, '/assets/app.js')).toBe(join(root, 'assets', 'app.js'));
  });

  it('serves the index of a folder', () => {
    expect(fileFor(root, '/')).toBe(join(root, 'index.html'));
    expect(fileFor(root, undefined)).toBe(join(root, 'index.html'));
  });

  it.each([
    ['an encoded slash', '/..%2fsecret.txt'],
    ['an encoded backslash', '/..%5csecret.txt'],
    ['encoded dots', '/%2e%2e/%2e%2e/secret.txt'],
    ['a sibling folder that starts with the same name', `/..%2f${basename(sibling)}%2fsecret.txt`],
  ])('never leaves the folder, also with %s', (_case, url) => {
    expect(fileFor(root, url)).toBeUndefined();
  });

  it.each([
    ['a file that does not exist', '/missing.html'],
    ['a folder with no index', '/empty/'],
    ['a path that is not valid encoding', '/%E0%A4%A'],
  ])('finds nothing for %s', (_case, url) => {
    expect(fileFor(root, url)).toBeUndefined();
  });
});

describe('createStaticServer', () => {
  /** @type {import('node:http').Server[]} */
  const servers = [];

  /** Starts a server on a free port, and returns its address. */
  async function start(read) {
    const server = createStaticServer(root, read);
    servers.push(server);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${String(server.address().port)}`;
  }

  afterEach(async () => {
    vi.restoreAllMocks();
    await Promise.all(servers.splice(0).map((server) => new Promise((done) => server.close(done))));
  });

  it('serves a file with its content type', async () => {
    const response = await globalThis.fetch(`${await start()}/iframe.html`);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(await response.text()).toBe('<p>iframe</p>');
  });

  it('answers 404 for a path outside the folder, without its content', async () => {
    const response = await globalThis.fetch(`${await start()}/..%2fsecret.txt`);

    expect(response.status).toBe(404);
    expect(await response.text()).toBe('');
  });

  it('answers 404 for a file that does not exist', async () => {
    expect((await globalThis.fetch(`${await start()}/missing.html`)).status).toBe(404);
  });

  it('answers 500, and says why, when a file cannot be read', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const failing = () =>
      new Readable({
        read() {
          this.destroy(new Error('EIO: i/o error'));
        },
      });

    const response = await globalThis.fetch(`${await start(failing)}/iframe.html`);

    expect(response.status).toBe(500);
    expect(logged).toHaveBeenCalledWith(expect.stringContaining('EIO: i/o error'));
  });

  it('cuts the response when the file fails halfway, so that it never looks complete', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    // The file sends its first part and then waits, so the test decides when it fails: always after
    // the status and that part have reached the browser, whatever the timing of the chunks.
    let failHalfway = () => undefined;
    const halfway = () => {
      const stream = new Readable({ read() {} });
      stream.push('<p>ifr');
      failHalfway = () => stream.destroy(new Error('EIO: i/o error'));
      return stream;
    };

    const response = await globalThis.fetch(`${await start(halfway)}/iframe.html`);
    expect(response.status).toBe(200);
    const body = response.body.getReader();
    const decoder = new TextDecoder();
    let received = '';
    while (received.length < '<p>ifr'.length) {
      const { value, done } = await body.read();
      if (done) break;
      received += decoder.decode(value, { stream: true });
    }
    expect(received).toBe('<p>ifr');

    failHalfway();

    await expect(body.read()).rejects.toThrow();
    expect(logged).toHaveBeenCalledWith(expect.stringContaining('EIO: i/o error'));
  });
});

describe('the script', () => {
  // Port 0 asks the system for a free port when the script listens, and the script says which one it
  // got. So the test never picks a port that something else may take before the script starts.
  it('starts as Playwright runs it, says where it listens, and serves a file of its folder', async () => {
    const script = spawn(process.execPath, [SCRIPT, root, '0'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const ended = new Promise((resolve) => script.once('exit', resolve));
    let stderr = '';
    script.stderr.setEncoding('utf8').on('data', (text) => {
      stderr += text;
    });

    try {
      const address = await listeningAddress(script);
      const response = await globalThis.fetch(`${address}/iframe.html`);

      expect(Number(new URL(address).port)).toBeGreaterThan(0);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
      expect(await response.text()).toBe('<p>iframe</p>');
      expect(stderr).toBe('');
    } finally {
      script.kill();
      await ended;
    }
  }, 15_000);

  it.each([
    ['no folder and no port', []],
    ['no port', [root]],
    ['a port that is not a number', [root, 'storybook']],
    ['a port out of range', [root, '70000']],
  ])('stops at once, with its usage, when it gets %s', (_case, args) => {
    const run = runScript(...args);

    expect(run.status).toBe(1);
    expect(run.stderr).toContain('Usage: node support/static-server.ts <folder> <port>');
  });

  it('stops when the folder does not exist, and says how to build it', () => {
    const run = runScript(join(base, 'missing'), '6007');

    expect(run.status).toBe(1);
    expect(run.stderr).toContain('pnpm build:storybook');
  });

  it('stops with a clear message, not a crash, when it cannot listen on its port', async () => {
    const taken = createTcpServer();
    await new Promise((resolve) => taken.listen(0, '127.0.0.1', resolve));
    const { port } = taken.address();

    try {
      const run = runScript(root, String(port));

      expect(run.status).toBe(1);
      expect(run.stderr).toContain(`Cannot listen on 127.0.0.1:${String(port)}`);
      expect(run.stderr).not.toMatch(/^\s+at /m);
    } finally {
      await new Promise((done) => taken.close(done));
    }
  });
});
