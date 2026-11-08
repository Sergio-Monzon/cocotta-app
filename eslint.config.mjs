import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

// Layers and purity come from ADR-0004. `tools/lint-control.mjs` proves that these rules fire.
// Limit of `@typescript-eslint/no-restricted-imports`: it only sees static imports, not `import()`
// (ADR-0004).

/** Other workspace packages, apps and adapters, by name or by relative path. */
const OUTSIDE_THE_DOMAIN = {
  group: [
    '@cocotta/*',
    '**/apps',
    '**/apps/**',
    '**/packages',
    '**/packages/**',
    '**/contracts',
    '**/contracts/**',
    '**/tokens',
    '**/tokens/**',
    '**/adapters',
    '**/adapters/**',
  ],
  message: 'The domain imports nothing from outside its package (ADR-0004).',
};

export default defineConfig(
  // The fixtures break the rules on purpose, and only `lint:control` reads them. The API types are
  // generated, and `client:check` compares them byte for byte.
  globalIgnores([
    '**/node_modules/',
    '**/coverage/',
    '**/dist/',
    'tools/lint-fixtures/',
    'apps/web/src/shared/api/schema.d.ts',
  ]),

  js.configs.recommended,

  {
    files: ['**/*.mjs'],
    languageOptions: { globals: { console: 'readonly', process: 'readonly' } },
  },

  // A plain script that the browser runs before the first paint (`apps/web/index.html`).
  {
    files: ['apps/web/public/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: { document: 'readonly', window: 'readonly' },
    },
  },

  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Named here so that a change in the preset cannot turn them off without anyone noticing.
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
    },
  },

  // Plain settings, checked by `tsc` in each package and by running them in the root, which has no
  // tsconfig to compile. They are outside the pure tsconfig of their package, so typed linting
  // cannot find them, and it would add nothing here.
  {
    files: ['**/vitest.config.ts', '**/vite.config.ts'],
    extends: [tseslint.configs.disableTypeChecked],
  },

  // The whole domain package: no imports from other layers, nothing that reads the clock or chance.
  {
    files: ['packages/domain/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', { patterns: [OUTSIDE_THE_DOMAIN] }],
      'no-restricted-properties': [
        'error',
        {
          object: 'Date',
          property: 'now',
          message: 'The instant comes in as an argument (ADR-0004).',
        },
        {
          object: 'Math',
          property: 'random',
          message: 'Randomness makes a rule impossible to test exactly (ADR-0004).',
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: 'The instant comes in as an argument (ADR-0004).',
        },
        {
          // `Date()` without `new` also reads the clock, and returns it as text.
          selector: "CallExpression[callee.name='Date']",
          message: 'The instant comes in as an argument (ADR-0004).',
        },
      ],
    },
  },

  // Domain code, unlike its tests, has no dependencies, so any bare specifier is outside.
  {
    files: ['packages/domain/src/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            OUTSIDE_THE_DOMAIN,
            {
              regex: '^[^.]',
              message: 'The domain has no dependencies: only relative imports (ADR-0004).',
            },
            {
              // Three levels up from `src/<rule>/` already leaves the package.
              regex: '^(\\.\\./){3,}',
              message: 'The domain imports nothing from outside its package (ADR-0004).',
            },
          ],
        },
      ],
    },
  },

  // Sentry only reaches the browser in the chunk of `shared/observability/sentry.ts`, which `main.tsx`
  // loads with `import()` when the build has a DSN (ADR-0006). A static import anywhere else would
  // put it in everyone's bundle. The rule does not see `import()`, and here that is the point.
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    ignores: ['apps/web/src/shared/observability/sentry.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@sentry/*'],
              allowTypeImports: true,
              message: 'Only shared/observability/sentry.ts loads Sentry (ADR-0006).',
            },
            {
              regex: '(^|/)sentry(\\.[jt]sx?)?$',
              allowTypeImports: true,
              message: 'Load it with import(), and only with a DSN, as main.tsx does (ADR-0006).',
            },
          ],
        },
      ],
    },
  },

  // A NestJS module is an empty class: all it says is in its decorator.
  {
    files: ['apps/api/**/*.ts'],
    rules: {
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
    },
  },

  // Use cases and ports: the application layer knows neither the framework, nor its adapters, nor
  // the shape of the HTTP contract.
  {
    files: ['apps/api/src/*/application/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@nestjs/*', 'kysely', 'kysely/*', 'pg', 'pg/*'],
              message:
                'The application layer does not depend on NestJS or the database (ADR-0004).',
            },
            {
              group: ['**/shared/database', '**/shared/database/**'],
              message: 'The application layer reaches the database through a port (ADR-0004).',
            },
            {
              group: ['**/adapters', '**/adapters/**'],
              message: 'Nothing in the application layer knows its adapters (ADR-0004).',
            },
            {
              group: ['@sentry/*', '**/shared/observability', '**/shared/observability/**'],
              message:
                'A use case throws, and the global filter reports what ends in a 5xx (ADR-0006).',
            },
            {
              group: [
                '@cocotta/contracts',
                '@cocotta/contracts/*',
                '**/contracts',
                '**/contracts/**',
              ],
              message: 'The HTTP adapter translates to the contract, not the use case (ADR-0004).',
            },
          ],
        },
      ],
    },
  },
);
