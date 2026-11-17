// The four themes of G1, chosen with the toolbar global of `.storybook/preview.tsx`, and the
// attributes that each one sets on the page. axe leaves `color-contrast-enhanced` (7:1) off by
// default, so `enhanced` says where it is turned on, as in `tests/accessibility.spec.ts`.
export const THEMES = [
  { global: 'light', theme: 'light', contrast: 'normal', enhanced: false },
  { global: 'dark', theme: 'dark', contrast: 'normal', enhanced: false },
  { global: 'light-more', theme: 'light', contrast: 'more', enhanced: true },
  { global: 'dark-more', theme: 'dark', contrast: 'more', enhanced: true },
] as const;

export type Theme = (typeof THEMES)[number];
