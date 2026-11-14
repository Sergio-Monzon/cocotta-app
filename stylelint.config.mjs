// Styles only take G1's values, compiled to CSS variables by `packages/tokens` (ADR-0008). Only
// Stylelint's own rules, and no preset: each rule here is one that `.claude/rules/web.md` asks for,
// and `tools/lint-control.mjs` proves that each one fires.

/** One G1 token, as `packages/tokens` emits it: `var(--cc-…)`, with no fallback. */
const TOKEN = /^var\(--cc-[a-z0-9-]+\)$/;

/** One token or several, separated by commas, as in `transition-duration: var(--a), var(--b)`. */
const TOKENS = /^var\(--cc-[a-z0-9-]+\)(\s*,\s*var\(--cc-[a-z0-9-]+\))*$/;

/** A time written by hand, such as `200ms` or `.3s`. The part of a token name never matches. */
const LITERAL_TIME = /(?<![\w-])[+-]?(\d*\.)?\d+m?s(?![\w-])/i;

/** A curve written by hand: a keyword, or a function such as `cubic-bezier()`. */
const LITERAL_EASING =
  /(?<![\w-])(ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end|cubic-bezier|steps)(?![\w-])/i;

/** What a color property may hold besides a token: these keywords are not colors of their own. */
const COLOR_KEYWORDS = [/^currentcolor$/i, 'transparent', 'inherit'];

export default {
  // Generated or downloaded CSS. The fixtures break the rules on purpose, and only `lint:control`
  // reads them.
  ignoreFiles: [
    '**/node_modules/**',
    '**/dist/**',
    '**/build/**',
    '**/coverage/**',
    '**/reports/**',
    '**/playwright-report/**',
    '**/test-results/**',
    '**/storybook-static/**',
    'tools/lint-fixtures/**',
  ],

  // A comment that turns a rule off must name the rule, say why, and still be needed.
  reportDescriptionlessDisables: true,
  reportInvalidScopeDisables: true,
  reportNeedlessDisables: true,

  rules: {
    // No color written by hand anywhere, also inside a shorthand such as `border`.
    'color-no-hex': true,
    'color-named': 'never',
    // Color functions build a color that is not a token, also from tokens (`color-mix()`).
    'function-disallowed-list': [
      'rgb',
      'rgba',
      'hsl',
      'hsla',
      'hwb',
      'lab',
      'lch',
      'oklab',
      'oklch',
      'color',
      'color-mix',
      'light-dark',
    ],

    // A color, duration, curve or font family property holds a token and nothing else.
    'declaration-property-value-allowed-list': {
      '/color$/': [TOKEN, ...COLOR_KEYWORDS],
      '/^(fill|stroke)$/': [TOKEN, ...COLOR_KEYWORDS, 'none'],
      '/^font(-family)?$/': [TOKEN, 'inherit'],
      '/^(transition|animation)-(duration|delay|timing-function)$/': [TOKENS],
    },

    // The shorthands mix names and values, so only the hand-written times and curves are refused.
    'declaration-property-value-disallowed-list': {
      '/^(transition|animation)$/': [LITERAL_TIME, LITERAL_EASING],
    },
  },
};
