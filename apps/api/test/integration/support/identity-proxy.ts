import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';

// A proxy between the Admin SDK of the API and the Auth emulator, to lose answers on purpose. The
// emulator does what it is asked, and the proxy decides whether the SDK hears about it: that is the
// one way to have Identity Platform create a user while `createUser` gets no answer (D-SIGNUPORPHAN).
// It logs nothing, because the body of a creation carries the password.

/**
 * - `forward`: every request and answer, as they are.
 * - `lose-creation-answers`: the emulator creates the user, and the proxy closes the connection
 *   instead of passing on its answer. The SDK repeats the request on `ECONNRESET`, 4 times, and
 *   the proxy loses those answers too, so `createUser` ends with a network error.
 * - `lose-creation-answers-refuse-deletion`: the same, and a deletion never reaches the emulator.
 * - `lose-first-creation-answer`: only the answer of the first creation is lost, and then the
 *   proxy forwards everything again. The resend of the SDK reaches the emulator, which answers that
 *   the uid already has a user: the one that the first request created.
 * - `refuse-creation`: the proxy answers a creation itself, without forwarding it, as Identity
 *   Platform answers when its email provider is turned off: `OPERATION_NOT_ALLOWED`, which the
 *   adapter does not translate.
 */
export type IdentityProxyMode =
  | 'forward'
  | 'lose-creation-answers'
  | 'lose-creation-answers-refuse-deletion'
  | 'lose-first-creation-answer'
  | 'refuse-creation';

export interface IdentityProxy {
  /** `host:port`, the value of `FIREBASE_AUTH_EMULATOR_HOST` for the Admin SDK. */
  host: string;
  mode: IdentityProxyMode;
  /** Closes the proxy and every connection to it: from then on, nothing answers. */
  close(): Promise<void>;
}

/** `POST …/accounts`: `createUser` of the Admin SDK (`FIREBASE_AUTH_SIGN_UP_NEW_USER`, 14.5.1). */
function isCreation(method: string | undefined, path: string): boolean {
  return method === 'POST' && /\/accounts(?:\?|$)/u.test(path);
}

/** `POST …/accounts:delete`: `deleteUser` (`FIREBASE_AUTH_DELETE_ACCOUNT`, 14.5.1). */
function isDeletion(path: string): boolean {
  return /\/accounts:delete(?:\?|$)/u.test(path);
}

export async function startIdentityProxy(emulatorHost: string): Promise<IdentityProxy> {
  const [hostname = '', port = ''] = emulatorHost.split(':');
  const proxy = { mode: 'forward' as IdentityProxyMode };

  const server = createServer((incoming, outgoing) => {
    const path = incoming.url ?? '';
    const creation = isCreation(incoming.method, path);
    if (proxy.mode === 'lose-creation-answers-refuse-deletion' && isDeletion(path)) {
      incoming.socket.destroy();
      return;
    }
    if (proxy.mode === 'refuse-creation' && creation) {
      incoming.resume();
      outgoing
        .writeHead(400, { 'content-type': 'application/json' })
        .end(JSON.stringify({ error: { code: 400, message: 'OPERATION_NOT_ALLOWED' } }));
      return;
    }
    const losesAnswer = proxy.mode !== 'forward' && creation;
    if (losesAnswer && proxy.mode === 'lose-first-creation-answer') proxy.mode = 'forward';
    const upstream = request(
      { hostname, port, method: incoming.method, path, headers: incoming.headers },
      (answer) => {
        if (losesAnswer) {
          // The emulator has answered, so the user exists. The SDK sees the connection reset.
          answer.resume();
          answer.on('end', () => incoming.socket.destroy());
          return;
        }
        outgoing.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(outgoing);
      },
    );
    upstream.on('error', () => incoming.socket.destroy());
    incoming.pipe(upstream);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port: proxyPort } = server.address() as AddressInfo;

  return Object.assign(proxy, {
    host: `127.0.0.1:${String(proxyPort)}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.closeAllConnections();
        server.close((error) => {
          if (error === undefined) resolve();
          else reject(error);
        });
      }),
  });
}
