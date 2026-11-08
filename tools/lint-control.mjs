// Negative control for ESLint: proves that the layer and purity rules still fire.
//
// A rule that stops firing makes no noise, so lint would stay green while the layers erode. Each
// fixture in `tools/lint-fixtures/` breaks the rules on purpose, and is linted with the real
// configuration as if it lived at the path of the zone it tests. A comment `lint-control: <rule>`
// marks each line that must be reported. Exits with 1 if a marked line is not reported, or if one
// of these rules reports a line that is not marked.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { ESLint } from 'eslint';

const ROOT = join(import.meta.dirname, '..');

const CONTROLS = [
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
];

const RULES_UNDER_CONTROL = [
  '@typescript-eslint/no-restricted-imports',
  '@typescript-eslint/no-explicit-any',
  '@typescript-eslint/no-floating-promises',
  '@typescript-eslint/switch-exhaustiveness-check',
  'no-restricted-properties',
  'no-restricted-syntax',
];

const eslint = new ESLint({
  cwd: ROOT,
  // These paths do not exist on disk, so no tsconfig contains them. Type information for them
  // comes from TypeScript's default project. The rest of the configuration is the real one.
  overrideConfig: {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: CONTROLS.map(({ lintedAs }) => lintedAs) },
      },
    },
  },
});

function expectedProblems(source) {
  return source.split('\n').flatMap((text, index) => {
    const rule = /\/\/ lint-control: (\S+)/.exec(text)?.[1];
    return rule === undefined ? [] : [`${index + 1} ${rule}`];
  });
}

const failures = [];
const rulesSeen = new Set();

for (const { fixture, lintedAs } of CONTROLS) {
  const source = await readFile(join(ROOT, 'tools/lint-fixtures', fixture), 'utf8');
  const [result] = await eslint.lintText(source, {
    filePath: join(ROOT, lintedAs),
    warnIgnored: true,
  });

  for (const message of result.messages.filter(({ fatal }) => fatal)) {
    failures.push(`${fixture}: ESLint could not read the file: ${message.message}`);
  }

  const expected = expectedProblems(source);
  const reported = result.messages
    .filter(({ ruleId }) => RULES_UNDER_CONTROL.includes(ruleId))
    .map(({ line, ruleId }) => `${line} ${ruleId}`);

  for (const problem of expected) {
    rulesSeen.add(problem.split(' ')[1]);
    if (!reported.includes(problem)) failures.push(`${fixture}:${problem} was NOT reported`);
  }
  for (const problem of reported) {
    if (!expected.includes(problem)) failures.push(`${fixture}:${problem} was not expected`);
  }

  console.log(`${fixture}, linted as ${lintedAs}: ${expected.length} lines checked`);
}

for (const rule of RULES_UNDER_CONTROL) {
  if (!rulesSeen.has(rule)) failures.push(`No fixture checks ${rule}`);
}

if (failures.length > 0) {
  console.error('\nLint control FAILED: the rules are not protecting the layers.');
  for (const failure of failures) console.error(`  ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`\nLint control passed: ${RULES_UNDER_CONTROL.length} rules fire as they should.`);
}
