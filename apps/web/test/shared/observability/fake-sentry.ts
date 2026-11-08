import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

// The same stand-in as in `apps/api/test`: each app keeps its own tests.

/** A local stand-in for Sentry's ingest: it keeps what the SDK sends, and nothing leaves the machine. */
export interface FakeSentry {
  /** A DSN that points the SDK here. */
  dsn: string;
  /** Each envelope as the raw text that arrived, to search it for anything that must not be there. */
  envelopes: string[];
  /** The error events inside those envelopes. */
  events(): Record<string, unknown>[];
  /** The type of every item that arrived: only `event` means no session, span or report went out. */
  itemTypes(): string[];
  close(): Promise<void>;
}

export async function startFakeSentry(): Promise<FakeSentry> {
  const envelopes: string[] = [];
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      const body = Buffer.concat(chunks);
      envelopes.push(body.toString('utf8'));
      // The browser transport sends from another origin, as in production.
      response
        .writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' })
        .end('{}');
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    dsn: `http://public@127.0.0.1:${String(port)}/1`,
    envelopes,
    events: () =>
      envelopes
        .flatMap(itemsIn)
        .filter(({ type }) => type === 'event')
        .map(({ payload }) => payload),
    itemTypes: () => envelopes.flatMap(itemsIn).map(({ type }) => type),
    close: () =>
      new Promise((resolve, reject) => {
        server.close((error) => {
          if (error === undefined) resolve();
          else reject(error);
        });
      }),
  };
}

/** An envelope is one header line, then a header line and a payload line for each item. */
function itemsIn(envelope: string): { type: string; payload: Record<string, unknown> }[] {
  const lines = envelope.split('\n').filter((line) => line !== '');
  const items: { type: string; payload: Record<string, unknown> }[] = [];
  for (let index = 1; index + 1 < lines.length; index += 2) {
    const header = JSON.parse(lines[index] ?? '{}') as { type?: string };
    const payload = JSON.parse(lines[index + 1] ?? '{}') as Record<string, unknown>;
    items.push({ type: header.type ?? 'unknown', payload });
  }
  return items;
}
