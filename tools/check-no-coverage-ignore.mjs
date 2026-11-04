// Fails if `packages/domain` contains a comment that hides code from coverage (ADR-0005).
//
// The 100 % in the domain means nothing if a comment can switch off the measurement.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const DOMAIN = join(ROOT, 'packages/domain');
const SKIPPED_FOLDERS = new Set(['node_modules', 'coverage']);
const IGNORE_COMMENT = /\b(?:v8|c8|istanbul)\s+ignore\b/i;

function filesIn(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (!entry.isDirectory()) return [path];
    return SKIPPED_FOLDERS.has(entry.name) ? [] : filesIn(path);
  });
}

const files = filesIn(DOMAIN);
const offenders = files.flatMap((file) =>
  readFileSync(file, 'utf8')
    .split('\n')
    .flatMap((text, index) =>
      IGNORE_COMMENT.test(text) ? [`${relative(ROOT, file)}:${index + 1}: ${text.trim()}`] : [],
    ),
);

if (offenders.length > 0) {
  console.error('Coverage-ignore comments are forbidden in the domain (ADR-0005):');
  for (const offender of offenders) console.error(`  ${offender}`);
  process.exitCode = 1;
} else {
  console.log(`No coverage-ignore comments in ${files.length} files of packages/domain.`);
}
