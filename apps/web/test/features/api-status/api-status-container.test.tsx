import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { promisify } from 'node:util';

import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiStatusContainer } from '../../../src/features/api-status/api-status-container';
import { createApiClient } from '../../../src/shared/api/client';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../../../src/shared/observability/report-errors';

/** Stands in for Sentry: what the container reports, and nothing else. */
const reportError = vi.fn<ReportHandledError>();

function renderContainer(baseUrl: string, timeoutMs?: number) {
  render(
    <AppIntlProvider>
      <ApiStatusContainer
        client={createApiClient(baseUrl)}
        timeoutMs={timeoutMs}
        reportError={reportError}
      />
    </AppIntlProvider>,
  );
}

/**
 * The text of the alert, once the failure is on screen. The live region is on the page from the
 * start, empty, so the test waits for the failure's text, not for the region (G2 § 0.5).
 */
async function failureShown(): Promise<string | null> {
  await screen.findByText(/no hemos podido conectar/);
  return screen.getByRole('alert').textContent;
}

/** An answer outside the contract is a bug, so it is reported with a code and no text. */
function expectReportedOutsideTheContract() {
  expect(reportError).toHaveBeenCalledOnce();
  expect(reportError).toHaveBeenCalledWith(expect.any(CodedError));
  expect(reportError.mock.calls[0]?.[0].code).toBe('API_CONTRACT_MISMATCH');
}

// A real server on a real socket: what is under test is what happens with a real response, or with
// no response at all, and a fake `fetch` would only repeat what the test assumes.
describe('ApiStatusContainer', () => {
  let server: Server | undefined;

  async function startServer(handler: (response: ServerResponse) => void): Promise<string> {
    server = createServer((_request, response) => {
      handler(response);
    });
    await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  }

  /** A port that nothing listens on: a server opens it, and closes it again. */
  async function unreachableUrl(): Promise<string> {
    const url = await startServer((response) => response.end());
    await stopServer();
    return url;
  }

  async function stopServer(): Promise<void> {
    const running = server;
    server = undefined;
    if (running === undefined) return;
    // One test leaves a connection open on purpose, and `close` alone would wait for it.
    running.closeAllConnections();
    await promisify(running.close.bind(running))();
  }

  afterEach(async () => {
    vi.unstubAllGlobals();
    reportError.mockClear();
    await stopServer();
  });

  function answerJson(body: unknown, status = 200) {
    return (response: ServerResponse) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(body));
    };
  }

  it('shows that it is checking until the answer arrives', async () => {
    const url = await startServer(answerJson({ status: 'ok' }));

    renderContainer(url);

    expect(screen.getByRole('status').textContent).toContain('comprobando');
    await screen.findByText(/la API responde: ok/);
  });

  it('shows the real answer of the API', async () => {
    const url = await startServer(answerJson({ status: 'ok' }));

    renderContainer(url);

    expect((await screen.findByText(/la API responde:/)).textContent).toContain(
      'Hecho: la API responde: ok.',
    );
    expect(reportError).not.toHaveBeenCalled();
  });

  // Without a network, with the API down or too slow, the failure state says it all: that is the
  // state of the API, not a bug, so nothing reaches Sentry.
  it('shows the failure, and reports nothing, when nothing listens at that address', async () => {
    renderContainer(await unreachableUrl());

    expect(await failureShown()).toContain('no hemos podido conectar');
    expect(reportError).not.toHaveBeenCalled();
  });

  it('shows the failure, and reports nothing, when the API answers with an error', async () => {
    renderContainer(await startServer(answerJson({ message: 'Internal' }, 500)));

    expect(await failureShown()).toContain('no hemos podido conectar');
    expect(reportError).not.toHaveBeenCalled();
  });

  // `openapi-fetch` reads an error body as JSON without throwing, so broken JSON does not turn an
  // error status into a broken contract (`fetch-api-status.test.ts` pins it).
  it('shows the failure, and reports nothing, when an error status carries broken JSON', async () => {
    const url = await startServer((response) => {
      response.writeHead(500, { 'content-type': 'application/json' });
      response.end('{"message":');
    });

    renderContainer(url);

    expect(await failureShown()).toContain('no hemos podido conectar');
    expect(reportError).not.toHaveBeenCalled();
  });

  it('shows the failure, and reports nothing, when the API never answers', async () => {
    const url = await startServer(() => {
      // Keeps the connection open and answers nothing.
    });

    renderContainer(url, 50);

    expect(await failureShown()).toContain('no hemos podido conectar');
    expect(reportError).not.toHaveBeenCalled();
  });

  // A success outside the contract means that the API, or the address the web was built with, is
  // wrong: a bug that someone has to fix, so it is reported.
  it('shows the failure, and reports it, when the answer is outside the contract', async () => {
    renderContainer(await startServer(answerJson({ status: 'down' })));

    expect(await failureShown()).toContain('no hemos podido conectar');
    expectReportedOutsideTheContract();
  });

  it('shows the failure, and reports it, when the answer is not even JSON, as with a page from a wrong address', async () => {
    const url = await startServer((response) => {
      response.writeHead(200, { 'content-type': 'text/html' });
      response.end('<!doctype html><title>Not the API</title>');
    });

    renderContainer(url);

    expect(await failureShown()).toContain('no hemos podido conectar');
    expectReportedOutsideTheContract();
  });

  it('keeps the error that broke the contract as the cause, out of the code', async () => {
    renderContainer(await startServer(answerJson({ status: 'down' })));
    await failureShown();

    const [reported] = reportError.mock.calls[0] ?? [];
    expect(reported?.cause).toBeInstanceOf(Error);
    expect(reported?.message).toBe('API_CONTRACT_MISMATCH');
  });

  it('asks past the HTTP cache of the browser, so that the answer is always live', async () => {
    const fetchSpy = vi.fn<(request: Request) => Promise<Response>>(() =>
      Promise.resolve(Response.json({ status: 'ok' })),
    );
    vi.stubGlobal('fetch', fetchSpy);

    renderContainer('http://api.test');
    await screen.findByText(/la API responde: ok/);

    expect(fetchSpy.mock.calls[0]?.[0].cache).toBe('no-store');
  });

  it('stops the request when the component goes away', async () => {
    let aborted = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (request: Request) =>
          new Promise<Response>((_resolve, reject) => {
            request.signal.addEventListener('abort', () => {
              aborted = true;
              reject(new Error('aborted'));
            });
          }),
      ),
    );

    const { unmount } = render(
      <AppIntlProvider>
        <ApiStatusContainer client={createApiClient('http://api.test')} reportError={reportError} />
      </AppIntlProvider>,
    );
    unmount();

    await vi.waitFor(() => {
      expect(aborted).toBe(true);
    });
    expect(reportError).not.toHaveBeenCalled();
  });
});
