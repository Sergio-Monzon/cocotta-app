import { describe, expect, it } from 'vitest';

import { findHookBypass } from './find-hook-bypass.mjs';

// What Claude Code writes for a commit with a multi-line message: the message comes from a
// here-document, inside `$(...)`, inside double quotes.
const HEREDOC_COMMIT = [
  `git commit -m "$(cat <<'EOF'`,
  'feat(hooks): refuse --no-verify, -n and HUSKY=0',
  '',
  'git commit --no-verify would skip them (see ADR-0005).',
  'HUSKY=0 git push too; even a stray ) is fine here.',
  'EOF',
  ')"',
].join('\n');

describe('findHookBypass refuses what skips the Git hooks', () => {
  it.each([
    ['--no-verify on git commit', 'git commit --no-verify -m "x"'],
    ['-n on git commit', 'git commit -n -m "x"'],
    ['--no-verify on git push', 'git push --no-verify'],
    ['--no-verify after the refspec', 'git push origin feat/x --no-verify'],
    ['HUSKY=0 before the command', 'HUSKY=0 git commit -m "x"'],
    ['a bypass after &&', 'git status && git commit --no-verify'],
    ['a bypass after ;', 'git status; git commit --no-verify -m x'],
    ['a bypass after ||', 'false || git push --no-verify'],
    ['a bypass after a pipe', 'echo y | git commit -n -m x'],
    ['a bypass on its own line', 'git add .\ngit commit --no-verify -m x'],
    ['a line continuation', 'git commit \\\n  --no-verify -m x'],
    ['a bypass inside a subshell', '(cd apps/api && git commit -n -m x)'],
    ['HUSKY=0 inside a group', '{ HUSKY=0 git commit -m x; }'],
    ['HUSKY=0 inside an if', 'if true; then HUSKY=0 git push; fi'],
    ['a bypass inside $(...)', 'echo "$(git push --no-verify)"'],
    ['a bypass inside backticks', 'echo `git push --no-verify`'],
    ['a bypass after a redirection', 'git commit -m x 2>&1 --no-verify | tail -5'],
    ['-n grouped with other short options', 'git commit -anm "x"'],
    ['-n after a grouped -a', 'git commit -an -m "x"'],
    ['the flag in double quotes', 'git commit "--no-verify" -m x'],
    ['the flag in single quotes', "git commit '-n' -m x"],
    ['a quoted subcommand', 'git com"mit" -n -m x'],
    ['an abbreviated --no-verify', 'git commit --no-veri -m x'],
    ['--no-verify on another subcommand', 'git merge --no-verify feature'],
    ['options before the subcommand', 'git -C apps/api -c color.ui=never commit -n -m x'],
    ['git by its path', '/usr/bin/git commit --no-verify -m x'],
    ['git.exe by its Windows path', '"C:\\Program Files\\Git\\cmd\\git.exe" commit -n -m x'],
    ['HUSKY=0 with a quoted value', 'HUSKY="0" git push'],
    ['HUSKY=0 after other variables', 'CI=1 HUSKY=0 git commit -m x'],
    ['HUSKY=0 through env', 'env HUSKY=0 git commit -m x'],
    ['HUSKY=0 exported first', 'export HUSKY=0 && git commit -m x'],
    ['HUSKY=0 set the cmd way', 'set HUSKY=0'],
    ['HUSKY set for every new process', 'setx HUSKY 0'],
    ['a lowercase husky=0', 'husky=0 git commit -m x'],
    ['core.hooksPath for one command', 'git -c core.hooksPath=/dev/null commit -m x'],
    ['core.hooksPath set', 'git config core.hooksPath /tmp/none'],
    ['core.hooksPath unset', 'git config --unset core.hooksPath'],
    ['core.hooksPath set the new way', 'git config set core.hookspath .git/hooks'],
    [
      'core.hooksPath from the environment',
      'GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.hooksPath git commit',
    ],
    ['a bypass inside bash -c', 'bash -c "git commit --no-verify -m x"'],
    ['a bypass inside sh -lc', "sh -lc 'HUSKY=0 git push'"],
    ['a bypass inside eval', 'eval "git push --no-verify"'],
    ['a bypass inside PowerShell', 'pwsh -Command "git commit --no-verify -m x"'],
    ['a bypass inside cmd', 'cmd /c "set HUSKY=0&& git commit -m x"'],
    ['bash -c after env', 'env bash -c "git commit --no-verify -m x"'],
    ['sh -c after sudo', "sudo sh -c 'git push --no-verify'"],
    ['bash -lc after command', 'command bash -lc "HUSKY=0 git commit -m x"'],
    ['eval after nice', 'nice eval "git push --no-verify"'],
    ['PowerShell after env', 'env pwsh -Command "git commit -n -m x"'],
  ])('%s', (_, command) => {
    expect(findHookBypass(command)).toBeDefined();
  });
});

describe('findHookBypass refuses the same in PowerShell', () => {
  it.each([
    ['--no-verify', 'git commit --no-verify -m "x"'],
    ['-n', 'git commit -n -m "x"'],
    ['the call operator', '& git push --no-verify'],
    ['HUSKY through $env', "$env:HUSKY = '0'; git commit -m x"],
    ['HUSKY through $env, without spaces', '$env:HUSKY=0; git commit -m x'],
    ['HUSKY inside a script block', '& { $env:HUSKY = 0; git commit -m x }'],
    ['HUSKY through Set-Item', 'Set-Item -Path Env:HUSKY -Value 0'],
    ['HUSKY through .NET', "[Environment]::SetEnvironmentVariable('HUSKY', '0', 'User')"],
    ['a flag after a backtick-escaped quote', 'git commit -m "it`"s" --no-verify'],
    ['a bypass inside $(...)', 'Write-Output "$(git push --no-verify)"'],
  ])('%s', (_, command) => {
    expect(findHookBypass(command, 'powershell')).toBeDefined();
  });
});

describe('findHookBypass lets ordinary commands through', () => {
  it.each([
    ['a plain commit', 'git commit -m "x"'],
    [
      'a message that mentions the flags',
      'git commit -m "docs: explain why --no-verify and -n fail"',
    ],
    ['a message that mentions HUSKY=0', 'git commit -m "HUSKY=0 is refused" -m "and so is -n"'],
    ['a message passed as a here-document', HEREDOC_COMMIT],
    ['a message that starts with -n', 'git commit -m "-n means no verify"'],
    ['a message glued to -m', 'git commit -mnice'],
    ['a dry-run push, whose -n is not --no-verify', 'git push -n origin feat/x'],
    ['--dry-run', 'git push --dry-run'],
    ['--no-verify as a pathspec after --', 'git log -- --no-verify'],
    ['--no-verify inside an option value', 'git log --grep=--no-verify'],
    ['a search for the flag', 'rg -n -- "--no-verify" docs'],
    ['a search for HUSKY=0', 'rg "HUSKY=0" CLAUDE.md'],
    ['echoing HUSKY=0', 'echo HUSKY=0 is forbidden'],
    ['reading core.hooksPath', 'git config core.hooksPath'],
    ['reading core.hooksPath with --get', 'git config --get core.hooksPath'],
    ['installing the hooks again', 'pnpm install && pnpm exec husky'],
    ['a comment', 'git status # never git commit --no-verify'],
    ['a here-document with an unquoted delimiter', 'cat <<EOF\ngit push --no-verify\nEOF'],
    ['other variables', 'CI=1 git commit -m x'],
    ['a harmless shell after a wrapper', 'env bash -c "git commit -m x"'],
  ])('%s', (_, command) => {
    expect(findHookBypass(command)).toBeUndefined();
  });

  it.each([
    ['a plain commit', 'git commit -m "x"'],
    ['a here-string message', "git commit -m @'\nfix: refuse --no-verify, don't skip\n'@"],
    ['a text that mentions HUSKY', 'Write-Output "HUSKY=0 is refused, see $env:PATH"'],
  ])('in PowerShell: %s', (_, command) => {
    expect(findHookBypass(command, 'powershell')).toBeUndefined();
  });
});

describe('findHookBypass explains each refusal', () => {
  it.each([
    ['git commit --no-verify', /--no-verify skips the Git hooks/],
    ['git commit -n', /git commit -n is --no-verify/],
    ['HUSKY=0 git commit', /HUSKY/],
    ['git config core.hooksPath x', /core\.hooksPath/],
  ])('%s', (command, reason) => {
    expect(findHookBypass(command)).toMatch(reason);
  });

  it('tells Claude what to do instead', () => {
    expect(findHookBypass('git push --no-verify')).toMatch(/fix what the hook reports/);
  });
});

describe('findHookBypass on a command that is cut short', () => {
  it.each([
    ['an unclosed quote', 'git commit -m "x --no-verify'],
    ['an unclosed $(', 'git commit -m "$(git push --no-verify'],
  ])('%s does not throw', (_, command) => {
    expect(() => findHookBypass(command)).not.toThrow();
  });

  it('still sees a bypass before the unclosed quote', () => {
    expect(findHookBypass('git commit --no-verify -m "x')).toBeDefined();
  });

  // Skipping such a body could hide a command after `$((1 << 2))`, which is no here-document.
  it.each([
    ['an unclosed here-document', "cat <<'EOF'\ngit push --no-verify"],
    ['a shift that looks like a here-document', 'echo $((1 << 2))\ngit commit --no-verify -m x'],
  ])('reads the lines after %s as commands', (_, command) => {
    expect(findHookBypass(command)).toBeDefined();
  });
});
