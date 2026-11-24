// Serves a folder of static files on 127.0.0.1, so that Playwright can open the static build of
// Storybook with no Compose and no extra package. Node runs this file as it is:
//   node support/static-server.ts <folder> <port>
// It prints one line once it listens, with its address, and a clear message when it cannot:
// Playwright shows the output of its web server, so a failure says what went wrong. Port 0 asks the
// system for any free port, and that line says which one it got, so a test needs no port chosen in
// advance. `tools/test/static-server.test.mjs` tests it.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, resolve, sep } from 'node:path';
import type { Readable } from 'node:stream';

const USAGE = 'Usage: node support/static-server.ts <folder> <port>';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/**
 * The file of `root` that a request path asks for: a file, or the `index.html` of a folder. Nothing
 * if it does not exist, if its encoding is not valid, or if it is outside `root`, also through an
 * encoded `/` or `\`, or into a sibling folder whose name starts with the same text.
 */
export function fileFor(root: string, url: string | undefined): string | undefined {
  try {
    const path = decodeURIComponent(new URL(url ?? '/', 'http://localhost').pathname);
    const file = resolve(join(root, path));
    if (file !== root && !file.startsWith(root + sep)) return undefined;
    const found = statSync(file).isDirectory() ? join(file, 'index.html') : file;
    return statSync(found).isFile() ? found : undefined;
  } catch {
    return undefined;
  }
}

/**
 * A server for the files of `root`: 404 for what `fileFor` does not find, and 500 for a file that
 * cannot be read. A file that fails halfway cuts the connection, so that it never looks complete.
 * `read` opens each file, and only a test passes another one.
 */
export function createStaticServer(
  root: string,
  read: (file: string) => Readable = createReadStream,
): Server {
  return createServer((request, response) => {
    const file = fileFor(root, request.url);
    if (file === undefined) {
      response.writeHead(404).end();
      return;
    }
    const stream = read(file);
    stream.on('error', (error) => {
      console.error(`Cannot read ${file}: ${error.message}`);
      if (response.headersSent) response.destroy();
      else response.writeHead(500).end();
    });
    // Released when the browser goes away before the end, so that no file stays open.
    response.on('close', () => stream.destroy());
    // The status goes out with the first chunk, so a file that cannot even be opened gets its 500.
    response.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
    stream.pipe(response);
  });
}

/** Stops at once with a message, because Playwright would otherwise wait for its whole timeout. */
function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function main(): void {
  const [folder, portText] = process.argv.slice(2);
  const port = Number(portText);
  if (folder === undefined || !Number.isInteger(port) || port < 0 || port > 65_535) fail(USAGE);

  const root = resolve(folder);
  if (!existsSync(root)) {
    fail(`Nothing to serve: ${root} does not exist. Run "pnpm build:storybook" first.`);
  }

  const server = createStaticServer(root);
  server
    .on('error', (error) => {
      fail(`Cannot listen on 127.0.0.1:${String(port)}: ${error.message}`);
    })
    .listen(port, '127.0.0.1', () => {
      // The port that it got: the one asked for, or the one that the system picked for 0.
      const { port: bound } = server.address() as AddressInfo;
      console.log(`Listening on http://127.0.0.1:${String(bound)}`);
    });
}

if (import.meta.main) main();
