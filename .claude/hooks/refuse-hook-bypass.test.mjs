import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const HOOK = join(import.meta.dirname, 'refuse-hook-bypass.mjs');

/** Runs the hook the way Claude Code does: the tool call as JSON on stdin. */
function runHook(input) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [HOOK], {
    input: typeof input === 'string' ? input : JSON.stringify(input),
    encoding: 'utf8',
  });
  return { status, stdout, stderr };
}

/** The input of a `PreToolUse` hook, as documented by Claude Code. */
function toolCall(command, toolName = 'Bash') {
  return {
    session_id: 'test',
    cwd: '.',
    hook_event_name: 'PreToolUse',
    tool_name: toolName,
    tool_input: { command, description: 'Test' },
  };
}

describe('the PreToolUse hook', () => {
  it.each([
    'git commit --no-verify -m "x"',
    'git commit -n -m "x"',
    'git push --no-verify',
    'HUSKY=0 git commit -m "x"',
    'git status && git commit --no-verify',
  ])('denies %s with a reason, and exits 0', (command) => {
    const { status, stdout } = runHook(toolCall(command));

    expect(status).toBe(0);
    expect(JSON.parse(stdout)).toEqual({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: expect.stringContaining('Git hooks'),
      },
    });
  });

  it('reads PowerShell commands with PowerShell quoting', () => {
    const { stdout } = runHook(toolCall('git commit -m "it`"s" --no-verify', 'PowerShell'));

    expect(JSON.parse(stdout).hookSpecificOutput.permissionDecision).toBe('deny');
  });

  it('prints nothing for an ordinary commit, so the normal permission flow applies', () => {
    const { status, stdout } = runHook(toolCall('git commit -m "x"'));

    expect(status).toBe(0);
    expect(stdout).toBe('');
  });

  it.each([
    ['input that is not JSON', 'not json'],
    ['no input at all', ''],
    ['a tool call without a command', { ...toolCall('x'), tool_input: {} }],
  ])('blocks the call with exit code 2 on %s', (_, input) => {
    const { status, stdout, stderr } = runHook(input);

    expect(status).toBe(2);
    expect(stdout).toBe('');
    expect(stderr).toMatch(/could not check the command/);
  });
});
