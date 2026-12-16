import type { CommandOutput } from '../../src/shared/cli/command-output.js';

/** Keeps what a command writes, in order, so a test can read it as the terminal would show it. */
export function recordingOutput(): CommandOutput & { lines: string[]; text(): string } {
  const lines: string[] = [];
  return {
    lines,
    log: (message) => lines.push(message),
    error: (message) => lines.push(message),
    text: () => lines.join('\n'),
  };
}
