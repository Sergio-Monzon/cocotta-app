// Claude Code `PreToolUse` hook, registered in `.claude/settings.json`: refuses the Bash and
// PowerShell commands that would skip the Git hooks (ADR-0005). `find-hook-bypass.mjs` decides.
//
// Claude Code sends the tool call as JSON on stdin. A refusal is a `deny` decision printed as JSON
// on stdout, with exit code 0, and its reason goes back to Claude. Any other command gets no output
// and exit code 0, so the normal permission flow applies. If the input cannot be read, the hook
// exits with 2, which also blocks the call: a guard that breaks must not let the command through.
import { findHookBypass } from './find-hook-bypass.mjs';

try {
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) input += chunk;

  const { tool_name: toolName, tool_input: toolInput } = JSON.parse(input);
  const command = toolInput?.command;
  if (typeof command !== 'string') throw new Error('the tool input has no command');

  const reason = findHookBypass(command, toolName === 'PowerShell' ? 'powershell' : 'bash');
  if (reason !== undefined) {
    const decision = {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: reason,
      },
    };
    process.stdout.write(`${JSON.stringify(decision)}\n`);
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(
    `refuse-hook-bypass: could not check the command, so it is refused: ${message}\n`,
  );
  process.exitCode = 2;
}
