// Finds the shell commands that would skip the Git hooks, so that the Claude Code hook in
// `.claude/settings.json` can refuse them (ADR-0005).
//
// Searching the text would also refuse a commit whose message only mentions `--no-verify`. So the
// command is first split into simple commands and words, the way a shell does it
// (`split-commands.mjs`), and each simple command is checked on its own. Where it cannot tell, it
// refuses.
import { splitCommands } from './split-commands.mjs';

const ADVICE =
  'The Git hooks are the quality gates of ADR-0005: run the command without it and fix what the ' +
  'hook reports. If a hook itself is broken, stop and tell the user.';

const REASONS = {
  noVerify: `--no-verify skips the Git hooks. ${ADVICE}`,
  commitShort: `git commit -n is --no-verify, and skips the Git hooks. ${ADVICE}`,
  husky: `Setting HUSKY can switch the Git hooks off. ${ADVICE}`,
  hooksPath:
    'Changing core.hooksPath points Git away from the hooks in .husky/, and pnpm install puts ' +
    `them back. ${ADVICE}`,
};

/**
 * Returns why `command` would skip the Git hooks, or `undefined` if it would not.
 *
 * @param {string} command The command line, as Claude passes it to its Bash or PowerShell tool.
 * @param {'bash' | 'powershell'} [shell] Which quoting rules apply.
 * @returns {string | undefined}
 */
export function findHookBypass(command, shell = 'bash') {
  // A .NET call cannot be split into words like a command, so it is matched as text.
  if (/SetEnvironmentVariable\s*\(\s*['"]HUSKY['"]/i.test(command)) return REASONS.husky;
  for (const words of splitCommands(command, shell)) {
    const reason = checkCommand(words, shell);
    if (reason !== undefined) return reason;
  }
  return undefined;
}

// ----------------------------------------------------------------------------------------------
// Each simple command

/** Commands that set the variables they receive as `NAME=value` arguments. */
const VARIABLE_SETTERS = new Set(['env', 'sudo', 'export', 'declare', 'typeset', 'local', 'set']);
const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh']);
const POWERSHELLS = new Set(['pwsh', 'powershell']);
const EVALUATORS = new Set(['eval', 'invoke-expression', 'iex']);

/** `HUSKY=0` turns the hooks off, and `GIT_CONFIG_*` can set `core.hooksPath` for one command. */
function setsHookVariable(text) {
  return /^husky=/i.test(text) || /^git_config\w*=.*hookspath/i.test(text);
}

/** The program a word runs: `/usr/bin/git` and `C:\...\git.exe` are both `git`. */
function programName(word) {
  return (word ?? '')
    .split(/[\\/]/)
    .pop()
    .toLowerCase()
    .replace(/\.exe$/, '');
}

/** Words that open a block, as in `{ HUSKY=0 git commit; }` or `then git push`. */
const RESERVED_WORDS = new Set([
  '{',
  '}',
  '!',
  'if',
  'then',
  'else',
  'elif',
  'do',
  'while',
  'until',
  'time',
  'try',
  'finally',
]);

/** @param {{ text: string, assignment: boolean }[]} words */
function checkCommand(words, shell) {
  let first = 0;
  while (first < words.length && RESERVED_WORDS.has(words[first].text)) first += 1;
  // Variables for this command only, as in `HUSKY=0 git commit`.
  while (first < words.length && words[first].assignment) {
    if (setsHookVariable(words[first].text)) return REASONS.husky;
    first += 1;
  }
  const texts = words.slice(first).map(({ text }) => text);
  const name = programName(texts[0]);
  // `git` may come after a wrapper such as `env`, `command`, `xargs` or `pnpm exec`.
  const gitAt = texts.findIndex((text) => programName(text) === 'git');
  const beforeGit = gitAt === -1 ? texts.slice(1) : texts.slice(1, gitAt);

  if (VARIABLE_SETTERS.has(name) && beforeGit.some(setsHookVariable)) return REASONS.husky;
  // `setx HUSKY 0` on Windows, for every process started afterwards.
  if (name === 'setx' && beforeGit.some((text) => text.toLowerCase() === 'husky')) {
    return REASONS.husky;
  }
  // PowerShell: `$env:HUSKY = '0'`, or `Set-Item Env:HUSKY 0`.
  if (
    /^\$env:husky\b/i.test(texts[0] ?? '') ||
    beforeGit.some((text) => /^env:[\\/]?husky$/i.test(text))
  ) {
    return REASONS.husky;
  }

  // A shell or `eval` may also come after a wrapper, as in `env bash -c '...'` or `sudo sh -c '...'`,
  // so every word up to `git` is tried as the program.
  const programs = gitAt === -1 ? texts.length : gitAt;
  for (let at = 0; at < programs; at += 1) {
    const nested = nestedCommand(programName(texts[at]), texts.slice(at + 1), shell);
    if (nested === undefined) continue;
    const reason = findHookBypass(nested.command, nested.shell);
    if (reason !== undefined) return reason;
  }
  return gitAt === -1 ? undefined : checkGit(texts.slice(gitAt + 1));
}

/** The command line that another shell, or `eval`, will run, if there is one. */
function nestedCommand(name, args, shell) {
  if (SHELLS.has(name)) {
    // `bash -c 'script'`, also `-lc` or `-ec`: the script follows the option.
    const option = args.findIndex((arg) => /^-[a-z]*c[a-z]*$/i.test(arg));
    return option === -1 ? undefined : { command: args[option + 1] ?? '', shell: 'bash' };
  }
  if (POWERSHELLS.has(name)) {
    // `pwsh -Command ...` or `-c`: the rest of the words are the command. Without that option,
    // every word is read as the command, which can only refuse more.
    const option = args.findIndex(
      (arg) => arg.length > 1 && '-command'.startsWith(arg.toLowerCase()),
    );
    return { command: args.slice(option + 1).join(' '), shell: 'powershell' };
  }
  if (name === 'cmd') {
    const option = args.findIndex((arg) => /^\/[ck]$/i.test(arg));
    return option === -1 ? undefined : { command: args.slice(option + 1).join(' '), shell: 'bash' };
  }
  if (EVALUATORS.has(name)) return { command: args.join(' '), shell };
  return undefined;
}

// ----------------------------------------------------------------------------------------------
// git

/** Options of `git` itself that take the next word as their value. */
const GIT_OPTIONS_WITH_VALUE = new Set([
  '-C',
  '-c',
  '--git-dir',
  '--work-tree',
  '--namespace',
  '--super-prefix',
  '--config-env',
  '--attr-source',
]);

/** `git commit` short options whose value is the rest of the word, or else the next word. */
const COMMIT_SHORT_WITH_VALUE = 'mFCct';
/** `git commit` short options whose optional value can only be the rest of the word. */
const COMMIT_SHORT_WITH_OPTIONAL_VALUE = 'uS';
/** `git commit` long options whose value can be the next word. */
const COMMIT_LONG_WITH_VALUE = new Set([
  '--message',
  '--file',
  '--reuse-message',
  '--reedit-message',
  '--fixup',
  '--squash',
  '--author',
  '--date',
  '--template',
  '--cleanup',
  '--trailer',
  '--pathspec-from-file',
]);

/** Git accepts any unambiguous start of a long option, so `--no-veri` is `--no-verify`. */
function isNoVerify(arg) {
  return arg.startsWith('--no-ver') && '--no-verify'.startsWith(arg);
}

function setsHooksPath(value) {
  return value !== undefined && /^core\.hookspath(=|$)/i.test(value);
}

/** @param {string[]} args The words after `git`. */
function checkGit(args) {
  let at = 0;
  while (at < args.length && args[at].startsWith('-')) {
    const option = args[at];
    if ((option === '-c' || option === '--config-env') && setsHooksPath(args[at + 1])) {
      return REASONS.hooksPath;
    }
    if (option.startsWith('--config-env=') && setsHooksPath(option.slice('--config-env='.length))) {
      return REASONS.hooksPath;
    }
    at += GIT_OPTIONS_WITH_VALUE.has(option) ? 2 : 1;
  }
  const subcommand = args[at];
  const rest = args.slice(at + 1);
  // After `--` come paths and patterns, not options.
  const end = rest.indexOf('--');
  const options = end === -1 ? rest : rest.slice(0, end);

  if (options.some(isNoVerify)) return REASONS.noVerify;
  if (subcommand === 'commit' && hasShortNoVerify(options)) return REASONS.commitShort;
  if (subcommand === 'config' && changesHooksPath(rest)) return REASONS.hooksPath;
  return undefined;
}

/** Finds `-n` in `git commit`, also grouped as in `-anm`, but not inside a value such as `-mnice`. */
function hasShortNoVerify(options) {
  for (let at = 0; at < options.length; at += 1) {
    const option = options[at];
    if (option.startsWith('--')) {
      if (COMMIT_LONG_WITH_VALUE.has(option)) at += 1;
      continue;
    }
    if (!option.startsWith('-')) continue;
    for (let letter = 1; letter < option.length; letter += 1) {
      const short = option[letter];
      if (short === 'n') return true;
      if (COMMIT_SHORT_WITH_VALUE.includes(short)) {
        if (letter === option.length - 1) at += 1;
        break;
      }
      if (COMMIT_SHORT_WITH_OPTIONAL_VALUE.includes(short)) break;
    }
  }
  return false;
}

const CONFIG_WRITES = new Set(['--unset', '--unset-all', '--add', '--replace-all', 'set', 'unset']);
const CONFIG_SECTION_WRITES = new Set([
  '--remove-section',
  '--rename-section',
  'remove-section',
  'rename-section',
]);

/** Reading `core.hooksPath` is fine; setting, unsetting or removing it is not. */
function changesHooksPath(args) {
  const key = args.findIndex((arg) => arg.toLowerCase() === 'core.hookspath');
  if (key === -1) {
    return args.some(
      (arg, at) => CONFIG_SECTION_WRITES.has(arg) && args[at + 1]?.toLowerCase() === 'core',
    );
  }
  if (args.slice(0, key).some((arg) => CONFIG_WRITES.has(arg))) return true;
  // A value after the key: `git config core.hooksPath <path>`.
  return args.slice(key + 1).some((arg) => !arg.startsWith('-'));
}
