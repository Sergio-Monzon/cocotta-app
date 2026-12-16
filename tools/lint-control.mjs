// Negative control for ESLint and Stylelint: proves that the rules of the layers, the purity of the
// domain and the web gates still fire (ADR-0004, ADR-0008).
//
// A rule that stops firing makes no noise, so lint would stay green while the layers erode. Each
// fixture in `tools/lint-fixtures/` breaks the rules on purpose, and is linted with the real
// configuration as if it lived at the path of the zone it tests. A comment `lint-control: <rule>`
// marks each line that must be reported. Exits with 1 if a marked line is not reported, or if one
// of these rules reports a line that is not marked.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { ESLint } from 'eslint';
import stylelint from 'stylelint';

const ROOT = join(import.meta.dirname, '..');

const CODE_CONTROLS = [
  { fixture: 'domain-code.ts', lintedAs: 'packages/domain/src/rule/lint-control.ts' },
  { fixture: 'domain-test.ts', lintedAs: 'packages/domain/test/rule/lint-control.test.ts' },
  { fixture: 'typed-rules.ts', lintedAs: 'packages/domain/src/rule/lint-control-typed.ts' },
  {
    fixture: 'application.ts',
    lintedAs: 'apps/api/src/recipes/application/use-cases/lint-control.ts',
  },
  { fixture: 'web-component.tsx', lintedAs: 'apps/web/src/features/rule/lint-control.tsx' },
  {
    fixture: 'web-observability.ts',
    lintedAs: 'apps/web/src/features/rule/lint-control-observability.ts',
  },
  { fixture: 'web-identity.ts', lintedAs: 'apps/web/src/features/rule/lint-control-identity.ts' },
  { fixture: 'web-text.tsx', lintedAs: 'apps/web/src/features/rule/lint-control-text.tsx' },
  { fixture: 'web-atom.tsx', lintedAs: 'apps/web/src/shared/ui/atoms/rule/lint-control.tsx' },
  // The same fixture in each app, at the same depth, so that its import resolves in both.
  { fixture: 'coded-error.ts', lintedAs: 'apps/api/src/recipes/lint-control-coded-error.ts' },
  { fixture: 'coded-error.ts', lintedAs: 'apps/web/src/features/lint-control-coded-error.ts' },
];

const CODE_RULES_UNDER_CONTROL = [
  '@typescript-eslint/no-restricted-imports',
  '@typescript-eslint/no-explicit-any',
  '@typescript-eslint/no-floating-promises',
  '@typescript-eslint/switch-exhaustiveness-check',
  'no-restricted-globals',
  'no-restricted-properties',
  'no-restricted-syntax',
  'formatjs/no-literal-string-in-jsx',
];

const STYLE_CONTROLS = [
  { fixture: 'web-styles.css', lintedAs: 'apps/web/src/features/rule/lint-control.module.css' },
];

const STYLE_RULES_UNDER_CONTROL = [
  'color-no-hex',
  'color-named',
  'function-disallowed-list',
  'declaration-property-value-allowed-list',
  'declaration-property-value-disallowed-list',
  // Not a rule, but what stops a comment from turning one off without saying why.
  '--report-descriptionless-disables',
];

const eslint = new ESLint({
  cwd: ROOT,
  // These paths do not exist on disk, so no tsconfig contains them. Type information for them
  // comes from TypeScript's default project. The rest of the configuration is the real one.
  overrideConfig: {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: CODE_CONTROLS.map(({ lintedAs }) => lintedAs),
          // The default limit of 8 guards against a glob that is too wide. These are exact paths.
          maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING: CODE_CONTROLS.length,
        },
      },
    },
  },
});

/** Lints a fixture with ESLint, as the file at `filePath`. */
async function lintCode(source, filePath) {
  const [result] = await eslint.lintText(source, { filePath, warnIgnored: true });
  return {
    unreadable: result.messages.filter(({ fatal }) => fatal).map(({ message }) => message),
    reported: result.messages.map(({ line, ruleId }) => ({ line, rule: ruleId })),
  };
}

/** Lints a fixture with Stylelint, as the file at `filePath`. */
async function lintStyle(source, filePath) {
  const {
    results: [result],
  } = await stylelint.lint({ code: source, codeFilename: filePath, cwd: ROOT });
  const unreadable = result.warnings
    .filter(({ rule }) => rule === 'CssSyntaxError')
    .map(({ text }) => text);
  if (result.ignored) unreadable.push('the configuration ignores this path');
  return { unreadable, reported: result.warnings.map(({ line, rule }) => ({ line, rule })) };
}

function expectedProblems(source) {
  return source.split('\n').flatMap((text, index) => {
    const rule = /(?:\/\/|\/\*) lint-control: (\S+)/.exec(text)?.[1];
    return rule === undefined ? [] : [`${index + 1} ${rule}`];
  });
}

/** Lints each fixture, and returns what went wrong. */
async function control({ controls, rulesUnderControl, lint }) {
  const failures = [];
  const rulesSeen = new Set();

  for (const { fixture, lintedAs } of controls) {
    const source = await readFile(join(ROOT, 'tools/lint-fixtures', fixture), 'utf8');
    const { unreadable, reported: messages } = await lint(source, join(ROOT, lintedAs));

    for (const message of unreadable) {
      failures.push(`${fixture}: the linter could not read the file: ${message}`);
    }

    const expected = expectedProblems(source);
    const reported = messages
      .filter(({ rule }) => rulesUnderControl.includes(rule))
      .map(({ line, rule }) => `${line} ${rule}`);

    for (const problem of expected) {
      rulesSeen.add(problem.split(' ')[1]);
      if (!reported.includes(problem)) failures.push(`${fixture}:${problem} was NOT reported`);
    }
    for (const problem of reported) {
      if (!expected.includes(problem)) failures.push(`${fixture}:${problem} was not expected`);
    }

    console.log(`${fixture}, linted as ${lintedAs}: ${expected.length} lines checked`);
  }

  for (const rule of rulesUnderControl) {
    if (!rulesSeen.has(rule)) failures.push(`No fixture checks ${rule}`);
  }
  return failures;
}

const failures = [
  ...(await control({
    controls: CODE_CONTROLS,
    rulesUnderControl: CODE_RULES_UNDER_CONTROL,
    lint: lintCode,
  })),
  ...(await control({
    controls: STYLE_CONTROLS,
    rulesUnderControl: STYLE_RULES_UNDER_CONTROL,
    lint: lintStyle,
  })),
];
const ruleCount = CODE_RULES_UNDER_CONTROL.length + STYLE_RULES_UNDER_CONTROL.length;

if (failures.length > 0) {
  console.error('\nLint control FAILED: the rules are not protecting the layers and the tokens.');
  for (const failure of failures) console.error(`  ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`\nLint control passed: ${ruleCount} rules fire as they should.`);
}
