import { Component, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { rootOptions } from '../../src/app/root-options';
import { CodedError } from '../../src/shared/errors/coded-error';
import type { ReportError } from '../../src/shared/observability/report-errors';

function Broken(): never {
  throw new CodedError('RECIPE_NOT_SHOWN');
}

/** Fails on its first render only, so that React can recover by rendering again. */
function failsOnce(): () => null {
  let renders = 0;
  return function FailsOnce() {
    renders += 1;
    if (renders === 1) throw new CodedError('FIRST_RENDER_FAILED');
    return null;
  };
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

// The React root of `main.tsx`, with a reporter that only remembers what it got. It renders as the
// page does, outside `act`: inside it, React throws an uncaught error back to the test instead of
// handing it to `onUncaughtError`.
describe('rootOptions', () => {
  let container: HTMLElement;
  let root: Root | undefined;
  const report = vi.fn<ReportError>();

  beforeEach(() => {
    container = document.body.appendChild(document.createElement('div'));
  });

  afterEach(() => {
    root?.unmount();
    root = undefined;
    container.remove();
    report.mockClear();
  });

  async function renderWithReporter(ui: ReactNode): Promise<void> {
    root = createRoot(container, rootOptions(report));
    root.render(ui);
    await vi.waitFor(() => {
      expect(report).toHaveBeenCalled();
    });
  }

  it('hands an error that nothing caught to the reporter, with the component stack', async () => {
    await renderWithReporter(<Broken />);

    expect(report).toHaveBeenCalledOnce();
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'RECIPE_NOT_SHOWN' }),
      expect.objectContaining({ componentStack: expect.stringContaining('Broken') as unknown }),
    );
  });

  it('hands an error that an error boundary caught to the reporter', async () => {
    await renderWithReporter(
      <Boundary>
        <Broken />
      </Boundary>,
    );

    expect(report).toHaveBeenCalledOnce();
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'RECIPE_NOT_SHOWN' }),
      expect.anything(),
    );
  });

  it('hands an error that React recovered from to the reporter, with ours as its cause', async () => {
    const FailsOnce = failsOnce();

    await renderWithReporter(<FailsOnce />);

    expect(report).toHaveBeenCalledOnce();
    // React wraps it in an error of its own, which says that it rendered again and recovered.
    expect(report.mock.calls[0]?.[0]).toMatchObject({
      cause: expect.objectContaining({ code: 'FIRST_RENDER_FAILED' }) as unknown,
    });
  });

  it('leaves every error to React when there is no reporter, as in a build without Sentry', () => {
    expect(rootOptions(undefined)).toEqual({});
  });
});
