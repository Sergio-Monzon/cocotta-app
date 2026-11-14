#!/usr/bin/env node
// WCAG 2.x contrast with simulated colour-vision deficiency.
//
// Ported from the brand tools of the project's private vault, `03-Marca/herramientas/contrast.mjs`,
// at vault commit 11b9217, with no change to the method or the output. Only the form changed:
// Prettier's layout, and the module test of the command line, which now uses `import.meta.main` as
// the other tools of this repository do (ADR-0008).
//
// Command line:  node tools/contrast/contrast.mjs <fg> <bg> [<fg> <bg> ...]
//   prints one line per pair:
//   #66564B on #F2E9DD: 5.83:1 | text AA PASS | large/icon AA(3:1) PASS | AAA(7:1) FAIL | deutan #5E5A4B/#EFEBDD 5.76:1 | protan 5.95:1
// Module:  import { ratio, simulate, simulatedRatio, contrastLine } from './contrast.mjs'
//
// Method:
// - Relative luminance and contrast ratio of WCAG 2.x (sRGB linearisation with the 0.04045
//   threshold; (L1 + 0.05) / (L2 + 0.05)).
// - Deuteranopia and protanopia simulated with the full-severity matrices of Machado, Oliveira and
//   Fernandes (2009), applied to linear RGB and clamped to [0, 1]. The simulated ratio uses the
//   luminance of those linear values (not rounded); the simulated colour that is printed is the same
//   value clamped to [0, 1] and rounded back to 8-bit sRGB.
// - Ratios are printed with two decimals; the PASS/FAIL thresholds (4.5, 3 and 7) compare the
//   unrounded ratio.

const MACHADO = {
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
};

const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const toSrgb = (l) => (l <= 0.0031308 ? 12.92 * l : 1.055 * Math.pow(l, 1 / 2.4) - 0.055);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/** Parses #RGB or #RRGGBB (case-insensitive) into [r, g, b] in 0..255. */
export function parseHex(hex) {
  let h = String(hex).trim().replace(/^#/, '');
  if (h.length === 3)
    h = h
      .split('')
      .map((c) => c + c)
      .join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h))
    throw new Error(`Colour not supported: ${hex} (use #RGB or #RRGGBB)`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
/** Formats [r, g, b] (0..255) as #RRGGBB in upper case. */
export const toHex = (rgb) =>
  '#' +
  rgb
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

/** WCAG 2.x relative luminance of a colour given as hex. */
export function luminance(hex) {
  const [r, g, b] = parseHex(hex).map((v) => toLin(v / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio between two hex colours (order does not matter). */
export function ratio(a, b) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Simulated linear RGB for 'deutan' or 'protan' (Machado et al. 2009, full severity), not clamped. */
export function simulateLinear(hex, type) {
  const m = MACHADO[type];
  if (!m) throw new Error(`Unknown deficiency: ${type} (use deutan or protan)`);
  const lin = parseHex(hex).map((v) => toLin(v / 255));
  return m.map((row) => row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2]);
}
/** Simulated colour for 'deutan' or 'protan', returned as #RRGGBB. */
export const simulate = (hex, type) =>
  toHex(simulateLinear(hex, type).map((l) => Math.round(clamp01(toSrgb(clamp01(l))) * 255)));
/** Contrast ratio between two colours as seen with the given deficiency (from the clamped, unrounded simulated values). */
export function simulatedRatio(a, b, type) {
  const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const x = lum(simulateLinear(a, type).map(clamp01)),
    y = lum(simulateLinear(b, type).map(clamp01));
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const pf = (r, t) => (r >= t ? 'PASS' : 'FAIL');
const fx = (r) => r.toFixed(2);

/** One output line, identical to the former contrast.js. */
export function contrastLine(fg, bg) {
  const F = toHex(parseHex(fg)),
    B = toHex(parseHex(bg));
  const r = ratio(F, B);
  const dF = simulate(F, 'deutan'),
    dB = simulate(B, 'deutan');
  return `${F} on ${B}: ${fx(r)}:1 | text AA ${pf(r, 4.5)} | large/icon AA(3:1) ${pf(r, 3)} | AAA(7:1) ${pf(r, 7)} | deutan ${dF}/${dB} ${fx(simulatedRatio(F, B, 'deutan'))}:1 | protan ${fx(simulatedRatio(F, B, 'protan'))}:1`;
}

// command line
if (import.meta.main) {
  const args = process.argv.slice(2);
  if (!args.length || args.length % 2) {
    console.error('Usage: node tools/contrast/contrast.mjs <fg> <bg> [<fg> <bg> ...]');
    process.exit(2);
  }
  for (let i = 0; i < args.length; i += 2) console.log(contrastLine(args[i], args[i + 1]));
}
