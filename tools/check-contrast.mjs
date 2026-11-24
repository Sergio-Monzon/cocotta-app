// Contrast of G2's component pairs in the four themes, read from the tokens of this repository
// (ADR-0008). Exits with 1 if a pair falls below its threshold, if a token of a pair does not
// resolve to a color or resolves to a translucent one, or if the negative control is not detected. `pnpm test` runs it through
// `tools/test/check-contrast.test.mjs`, so the CI checks it on every push.
//
// Ported from the private vault of the project, at vault commit 11b9217:
// `03-Marca/06_Guia_Marca_A/G2/herramientas/contraste_componentes.mjs` (G2, part B, E09-1), with
// its dependency `03-Marca/herramientas/contrast.mjs`, now `tools/contrast/contrast.mjs`. The 22
// pairs, their order, their thresholds and the negative control are the vault's. What changed:
// - The tokens come from `packages/tokens/tokens`, not from the vault's copy of G1, with the same
//   list of files per theme minus `brand.json`, which this repository does not keep and which no
//   color refers to (`packages/tokens/README.md`).
// - Each threshold compares the exact ratio, where the vault compared the one printed with two
//   decimals. It can only be stricter, never looser.
// - The ratios come from importing `contrast.mjs` instead of running it once per theme.
// - The labels and messages are in English, like the rest of the code, and the check is a function,
//   so that a test can feed it pairs and themes that must fail.
// - Six pairs of M1 follow the 22, in `STATE_PAIRS`: the hover and pressed text of the secondary
//   button and of links (D-HOVER and D-LINKSTATE). Twelve more, in `CONTROL_PAIRS`, are those of
//   the form controls (D-SWITCHOFF, D-STATETOKENS, D-FIELDERROR and D-INACTIVE), and nine, in
//   `CHOICE_PAIRS`, those of the checkbox, the switch and the onboarding option. Two more, in
//   `OVERLAY_PAIRS`, are the border of the sheet and the dialog (D-OVERLAYBORDER), only in the dark
//   themes, one of them against the scrim laid over the canvas: a background can be a translucent
//   token over an opaque one, composited as the browser does and as G1 measures the photo veil.
//   One more, in `TOAST_PAIRS`, is the fill of the toast, which has no border, against
//   `surface.alt` (D-TOASTBORDER).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { contrastLine, parseHex, ratio, toHex } from './contrast/contrast.mjs';

const TOKENS = join(import.meta.dirname, '../packages/tokens/tokens');

/** The four themes: the file of each, and its name in the report. */
export const THEMES = {
  light: ['light', 'Light'],
  dark: ['dark', 'Dark'],
  highContrast: ['high-contrast', 'Light at 7:1'],
  darkHighContrast: ['dark-high-contrast', 'Dark at 7:1'],
};

/**
 * The 7:1 themes ask for 7:1 for text and 4.5:1 for shapes. The others, for 4.5:1 and 3:1. Named one
 * by one, like the dark themes, so that a new theme is never classified by the end of its name.
 */
const HIGH_CONTRAST_THEMES = new Set(['highContrast', 'darkHighContrast']);
export const isHighContrast = (theme) => HIGH_CONTRAST_THEMES.has(theme);

const DARK_THEMES = new Set(['dark', 'darkHighContrast']);

const HEX = /^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/;
const HEX_WITH_ALPHA = /^#[0-9A-Fa-f]{8}$/;

/**
 * A color of eight hexadecimal digits laid over an opaque one, as the browser composites it, in
 * sRGB and rounded to whole channels. G1, annex A, gives the veil of the 7:1 themes over a white
 * photo, `#140F0CB8` over `#FFFFFF`, as `#555250`. A color of six digits covers what is under it.
 */
export function over(top, under) {
  const alpha = HEX_WITH_ALPHA.test(top) ? Number.parseInt(top.slice(7, 9), 16) / 255 : 1;
  const [above, below] = [parseHex(top.slice(0, 7)), parseHex(under)];
  return toHex(above.map((channel, i) => Math.round(channel * alpha + below[i] * (1 - alpha))));
}

/** The layers of one side of a pair: one token, or several from the top down. */
const layersOf = (side) => (Array.isArray(side) ? side : [side]);

/** How the report names one side of a pair, such as `color.scrim.modal over color.surface.default`. */
const nameOf = (side) => layersOf(side).join(' over ');

/**
 * The color of one side of a pair in a theme: the token that it names, or its layers composited
 * from the bottom up. `undefined` if a layer does not resolve to a color.
 */
export function colorOf(resolve, side) {
  const colors = layersOf(side).map((key) => resolve(key));
  if (colors.some((color) => !HEX.test(String(color)))) return undefined;
  return colors.reduceRight((under, top) => over(top, under));
}

/** G2's component pairs: [label, foreground token, background token, kind], kind `text` or `ui`. */
export const PAIRS = [
  ['button-serious · text', 'button-serious.foreground', 'button-serious.background', 'text'],
  [
    'button-serious · shape against the canvas',
    'button-serious.background',
    'color.surface.default',
    'ui',
  ],
  [
    'button-serious · shape against a sheet or dialog',
    'button-serious.background',
    'color.surface.raised',
    'ui',
  ],
  ['toast · text', 'toast.foreground', 'toast.background', 'text'],
  ['toast · shape against the canvas', 'toast.background', 'color.surface.default', 'ui'],
  ['ai-chip · text', 'ai-chip.foreground', 'ai-chip.background', 'text'],
  ['ai-chip · border against the card', 'ai-chip.border', 'color.surface.raised', 'ui'],
  ['ai-chip · border against the canvas', 'ai-chip.border', 'color.surface.default', 'ui'],
  [
    'ai.notice · border and icon against its background',
    'color.ai.notice.border',
    'color.surface.raised',
    'ui',
  ],
  ['celebrate-pill · text', 'celebrate-pill.foreground', 'celebrate-pill.background', 'text'],
  [
    'celebrate-pill · border against surface.alt (brief celebration)',
    'celebrate-pill.border',
    'color.surface.alt',
    'ui',
  ],
  [
    'celebrate-pill · border against the canvas',
    'celebrate-pill.border',
    'color.surface.default',
    'ui',
  ],
  ['badge.level · glyph on the fill', 'color.badge.level.glyph', 'color.badge.level.fill', 'ui'],
  [
    'badge.level · contour against the canvas',
    'color.badge.level.contour',
    'color.surface.default',
    'ui',
  ],
  [
    'badge.level · contour against the card',
    'color.badge.level.contour',
    'color.surface.raised',
    'ui',
  ],
  [
    'badge.level · ribbon border against the canvas',
    'color.badge.level.ribbon-border',
    'color.surface.default',
    'ui',
  ],
  [
    'badge.level · unearned: contour against the canvas',
    'color.badge.level.contour-unearned',
    'color.surface.default',
    'ui',
  ],
  [
    'badge.level · unearned: glyph on surface.alt',
    'color.badge.level.glyph-unearned',
    'color.surface.alt',
    'ui',
  ],
  ['progress · fill against the track', 'color.progress.fill', 'color.progress.track', 'ui'],
  ['progress · fill against the card', 'color.progress.fill', 'color.surface.raised', 'ui'],
  ['checkbox · border against the canvas (15b)', 'checkbox.border', 'color.surface.default', 'ui'],
  ['checkbox · check mark on its background', 'checkbox.check', 'checkbox.background', 'ui'],
];

/**
 * The three surfaces where G1 measures the color of links and the border of a component (annex A,
 * «Acento (texto, enlace…)» and «Borde de componente (campo, casilla)»).
 */
const SURFACES = [
  ['the canvas', 'color.surface.default'],
  ['surface.alt', 'color.surface.alt'],
  ['the card', 'color.surface.raised'],
];

/**
 * Not the vault's: the PO's decisions D-HOVER and D-LINKSTATE (M1, 15/11/2026), written into G2
 * § 0.2. The text of the secondary button and of links takes `brand.primary-hover` on hover and
 * `brand.primary-pressed` when pressed, on the surfaces where G1 measures links. The outline of the
 * secondary button takes the same colors, and the text threshold is above the one for shapes.
 */
export const STATE_PAIRS = [
  ['hover', 'color.brand.primary-hover'],
  ['pressed', 'color.brand.primary-pressed'],
].flatMap(([state, foreground]) =>
  SURFACES.map(([surface, background]) => [
    `secondary button and link · ${state} text against ${surface}`,
    foreground,
    background,
    'text',
  ]),
);

/**
 * Not the vault's either: the PO's decisions on the form controls (M1, 17/11/2026), written into G2
 * § 0.2. All but the last are shapes:
 * - D-SWITCHOFF: the off switch has a `surface.alt` track with an inset `border.strong` border, and
 *   a `text.secondary` thumb with no icon. Both are measured against the track.
 * - D-STATETOKENS: the border of a control on hover and when pressed, on the three surfaces.
 * - D-FIELDERROR: the border of a text field with an error, on the same three surfaces. Its lowest is
 *   against the field's own background, `surface.raised`, in dark.
 * - D-INACTIVE: the text of every focusable inactive control, the button's and the field's, is
 *   `text.secondary` on `surface.alt`, measured as text.
 */
export const CONTROL_PAIRS = [
  [
    'switch, off · track border against its track',
    'color.border.strong',
    'color.surface.alt',
    'ui',
  ],
  ['switch, off · thumb against its track', 'color.text.secondary', 'color.surface.alt', 'ui'],
  ...[
    ['control · hover border', 'color.control.border-hover'],
    ['control · pressed border', 'color.control.border-pressed'],
    ['text field, error · border', 'color.status.error.border'],
  ].flatMap(([label, foreground]) =>
    SURFACES.map(([surface, background]) => [
      `${label} against ${surface}`,
      foreground,
      background,
      'ui',
    ]),
  ),
  [
    'inactive control · text against its surface.alt',
    'color.text.secondary',
    'color.surface.alt',
    'text',
  ],
];

/**
 * Not the vault's either: what the checkbox, the switch and the onboarding option add (G2 § 0.2,
 * PR-17 and PR-18, with the PO's decisions of 17/11/2026), all shapes. G1 already measures these
 * colors for other uses, such as the text of the primary button; here they are measured as these
 * controls combine them:
 * - the on switch: its thumb and its check, `brand.on-primary`, against its track, which takes the
 *   colors of the primary button on hover and when pressed (D-CONTROLSTATES);
 * - the border of the on switch's track and of the chosen option, `brand.primary-border`, on the
 *   three surfaces;
 * - the dot of the chosen option, `brand.primary-text`, on its card, `surface.raised`;
 * - the border of the checkbox against its own background, and the ring of a radio on the card.
 */
export const CHOICE_PAIRS = [
  ...[
    ['at rest', 'color.brand.primary'],
    ['on hover', 'color.brand.primary-hover'],
    ['when pressed', 'color.brand.primary-pressed'],
  ].map(([state, track]) => [
    `switch, on · thumb and check against its track ${state}`,
    'color.brand.on-primary',
    track,
    'ui',
  ]),
  ...SURFACES.map(([surface, background]) => [
    `switch, on, and chosen option · border against ${surface}`,
    'color.brand.primary-border',
    background,
    'ui',
  ]),
  [
    'chosen option · dot against the card',
    'color.brand.primary-text',
    'color.surface.raised',
    'ui',
  ],
  ['checkbox · border against its own background', 'checkbox.border', 'checkbox.background', 'ui'],
  ['radio · ring against the card', 'color.border.strong', 'color.surface.raised', 'ui'],
];

/**
 * Not the vault's either: the PO's decision D-OVERLAYBORDER (M1, 18/11/2026). The border of the sheet
 * and the dialog, `color.overlay.border`, a shape, against what lies on each side of it: outside,
 * the scrim laid over the canvas; inside, the sheet, `surface.raised`. In the light themes the
 * border is `surface.raised` itself, out of sight as on G2's board, so these pairs are drawn only in
 * the dark themes. Their lowest are 3.65:1 and 3.02:1 in dark, and 6.52:1 and 5.84:1 at 7:1.
 */
export const OVERLAY_PAIRS = [
  [
    'sheet and dialog · border against the scrim over the canvas',
    'color.overlay.border',
    ['color.scrim.modal', 'color.surface.default'],
    'ui',
  ],
  [
    'sheet and dialog · border against the sheet',
    'color.overlay.border',
    'color.surface.raised',
    'ui',
  ],
].map((pair) => [...pair, { themes: ['dark', 'darkHighContrast'] }]);

/**
 * Not the vault's either: the PO's decision D-TOASTBORDER (M1, 19/11/2026). The toast has no border,
 * so its fill, `toast.background` (`action.serious.bg`, which is `text.primary`), must stand out from
 * the surfaces by itself, a shape. G1's annex A measures it against the canvas (in `PAIRS`) and, as
 * `text.primary`, against the card in the four themes, but against `surface.alt` only in dark at
 * 7:1, so that pair is measured here. Its lowest is 13.07:1, in light.
 */
export const TOAST_PAIRS = [
  ['toast · shape against surface.alt', 'toast.background', 'color.surface.alt', 'ui'],
];

/**
 * The serious button painted with `color.text.inverse`, the mistake that its own token prevents. It
 * must fail in the dark themes: if it passed, the check could not see that mistake. In the light
 * themes it passes, which is why nobody would notice it there.
 */
export const NEGATIVE_CONTROL = [
  'NEGATIVE CONTROL · text.inverse on action.serious.bg',
  'color.text.inverse',
  'color.action.serious.bg',
  'text',
];

const flat = (o, p = [], acc = {}) => {
  for (const [k, v] of Object.entries(o)) {
    if (k.startsWith('$')) continue;
    if (v && typeof v === 'object' && '$value' in v) acc[[...p, k].join('.')] = v;
    else if (v && typeof v === 'object') flat(v, [...p, k], acc);
  }
  return acc;
};
const rd = (f) => JSON.parse(readFileSync(f, 'utf8'));

/**
 * Reads the tokens of each theme, as `packages/tokens/src/build-tokens.ts` does: the shared files and
 * the file of the theme. Returns, per theme, a function that resolves a token to its final value, or
 * to `undefined` if it does not exist or its references go nowhere.
 */
export function readThemes(tokens = TOKENS) {
  const component = readdirSync(join(tokens, 'component'))
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => `component/${f}`);
  const common = [
    'primitives/color.json',
    'primitives/dimension.json',
    'semantic/global.json',
    'semantic/color-aliases.json',
    'typography.json',
    'motion.json',
    ...component,
  ];

  const ctx = {};
  for (const [t, [file]] of Object.entries(THEMES)) {
    const all = {};
    for (const f of [...common, `semantic/${file}.json`])
      Object.assign(all, flat(rd(join(tokens, f))));
    const resolve = (v, depth = 0) => {
      if (depth > 20) return undefined;
      if (typeof v === 'string') {
        const m = /^\{([^}]+)\}$/.exec(v);
        if (!m) return v;
        return m[1] in all ? resolve(all[m[1]].$value, depth + 1) : undefined;
      }
      return v;
    };
    ctx[t] = (k) => (k in all ? resolve(all[k].$value) : undefined);
  }
  return ctx;
}

/**
 * Checks each pair, and the negative control, in each theme of `themes` where the pair is drawn. A
 * pair is `[label, foreground, background, kind]`, and a fifth element, `{ themes }`, limits it to
 * those themes. Its background may be several tokens from the top down, which are composited.
 * Returns the lines of the report, the pairs that passed out of the total, and the failures: pairs
 * below their threshold, tokens that do not resolve to a color, a foreground or a lowest layer that
 * is translucent, and a negative control that a dark theme did not detect.
 */
export function checkComponentContrast(
  themes,
  {
    pairs = [
      ...PAIRS,
      ...STATE_PAIRS,
      ...CONTROL_PAIRS,
      ...CHOICE_PAIRS,
      ...OVERLAY_PAIRS,
      ...TOAST_PAIRS,
    ],
    negativeControl = NEGATIVE_CONTROL,
  } = {},
) {
  const out = [
    '# Component pairs resolved from packages/tokens, in the four themes. Threshold: text 4.5:1, and',
    '# 7:1 in the 7:1 themes; shapes 3:1, and 4.5:1 in the 7:1 themes. A pair below its threshold, one',
    '# that does not resolve or one with a translucent color fails. At the end of each theme, a',
    '# negative control.',
  ];
  let fails = 0;
  let passed = 0;
  let total = 0;

  for (const t of Object.keys(THEMES)) {
    const v = themes[t],
      hc = isHighContrast(t);
    out.push(
      '',
      `### ${THEMES[t][1]} (text ${hc ? '7:1' : '4.5:1'}, shapes ${hc ? '4.5:1' : '3:1'})`,
    );
    const list = [...pairs, negativeControl];
    for (const p of list) {
      if (p[4]?.themes !== undefined && !p[4].themes.includes(t)) {
        out.push(`# ${p[0]} · not drawn in ${THEMES[t][1]}`);
        continue;
      }
      if (p !== negativeControl) total++;
      // A pair that does not resolve fails on its own, and the rest of the theme is still checked,
      // so one broken token cannot hide another regression.
      const unresolved = [p[1], ...layersOf(p[2])].filter((k) => !HEX.test(String(v(k))));
      if (unresolved.length) {
        fails++;
        out.push(`# ${p[0]} · UNRESOLVED in ${THEMES[t][1]}: ${unresolved.join(', ')}`);
        continue;
      }
      // A color with transparency has no ratio of its own: its contrast depends on what lies under
      // it. It fails the same way, instead of letting `parseHex` stop the whole check. Only a layer
      // laid over another one, in a background, may be translucent.
      const translucent = [p[1], layersOf(p[2]).at(-1)].filter((k) => HEX_WITH_ALPHA.test(v(k)));
      if (translucent.length) {
        fails++;
        out.push(
          `# ${p[0]} · TRANSLUCENT in ${THEMES[t][1]}: ${translucent.map((k) => `${k} ${v(k)}`).join(', ')}`,
        );
        continue;
      }
      const [fg, bg] = [v(p[1]), colorOf(v, p[2])];
      const r = ratio(fg, bg);
      const th = p[3] === 'text' ? (hc ? 7 : 4.5) : hc ? 4.5 : 3;
      const pass = r >= th;
      let verdict;
      if (p === negativeControl) {
        const darkTheme = DARK_THEMES.has(t);
        if (darkTheme) verdict = pass ? 'CONTROL NOT DETECTED' : 'fails, as it should';
        else verdict = pass ? 'passes in this theme, which is why light hides it' : 'fails';
        if (darkTheme && pass) fails++;
      } else {
        verdict = pass ? 'PASS' : 'FAIL';
        if (pass) passed++;
        else fails++;
      }
      out.push(
        `# ${p[0]} · ${p[1]} / ${nameOf(p[2])} [${p[3]}, ${th}:1] → ${verdict}`,
        contrastLine(fg, bg),
      );
    }
  }

  out.push('', `# ${passed} of ${total} pairs pass · ${fails} failures`);
  return { lines: out, passed, total, failures: fails };
}

function main() {
  const report = checkComponentContrast(readThemes());
  console.log(report.lines.join('\n'));
  process.exitCode = report.failures ? 1 : 0;
}

if (import.meta.main) main();
