---
name: new-component
description: 'Trigger: new UI component, atom, molecule, page template, shared/ui, D-COMP, G2 sheet. Build a web component from G1 and G2, test-first, with stories and axe in four themes.'
license: MIT
metadata:
  author: 'cocotta'
  version: '1.6'
---

## Activation Contract

Load when asked for a new atom, molecule or page template in `apps/web/src/shared/ui`, from D-COMP or a G2 sheet. Not for a screen with its data, a `features/` container or a token change.

## Hard Rules

- G1 and G2 rule over any design skill. Every color, font, size, space, radius, duration, curve and text is a `--cc-*` token or a G2 catalog key. Never invent one: ask the PO ([web rules](../../rules/web.md)); meanwhile use the closest token, say which, and record the question.
- No literal text: catalog ids in props typed `MessageId` (`labelId`, `values`), never `label`.
- No data fetching in `shared/ui`: data comes by props.
- Never only color: chosen, active, pressed, not linked and level also carry shape, mark or text.
- Icons only through `Icon`; a Lucide icon is one line in `lucide-icons.ts`.
- A closed prop (variant, tone, name) read through a map is checked with `Object.hasOwn`, and an unknown value throws `new CodedError(CODES.<NAME>_UNKNOWN)`, with the code added to `shared/errors/codes.ts` and its test.
- Tests first: RED, then GREEN. Never lower a threshold, ignore coverage, use `--no-verify`, or edit `e2e/stories/accessibility.spec.ts` to pass.

## Decision Gates

| Question | Answer |
| --- | --- |
| Atom or molecule? | Atom: one element, maybe with an `Icon`. Molecule: atoms joined into one meaning, like `Status`. Larger: ask |
| The layout of a page, with no data and no state? | A template, in `shared/ui/templates/<name>/`, with the same rules and steps, like `FormPage` (D-FORMPAGE) |
| Needs data? | Not here: a `features/` container passes it down |
| Navigates or acts? | `<a href>` navigates; anything else is a `<button>`, even if G2 draws it as a link |
| Interactive? | 44 px (`--cc-size-touch-min`) with `box-sizing: border-box`, which only `<button>` has by default, and the focus ring of `button.module.css` |
| Says something live? | `Status`, mounted before its message |
| The board draws a variant whose text G2's catalog lacks? | Do not build it: record it as open, or as a PO question |

## Execution Steps

1. Read the feature document in `odd/tasks/` and the [sources](references/sources.md): the G2 sheet, the board's CSS class, G1 and the catalog. List each value with its token; mark the undefined ones.
2. Create `shared/ui/{atoms,molecules,templates}/<name>/` and its test folder under `apps/web/test/shared/ui/`.
3. Copy into `es-ES.json` the G2 keys that the component and its stories use, `es-ES` text byte for byte, sorted. `message-ids.d.ts` types them.
4. Write the tests from the [skeletons](assets/skeletons.md) against an empty component, and run `pnpm exec vitest run --project web <test>`: RED.
5. Write the component and its `.module.css` with tokens only: GREEN.
6. Write `<name>.stories.tsx`: one story per variant and state, focus with `play`, and one on each surface G1 measures its colors on. `pnpm test:stories` runs axe on each one in the four themes, AAA at 7:1. To prove it, point its text colors at `--cc-color-border-subtle`: its active stories must fail in the four themes. The inactive ones still pass, because axe skips the contrast of a control with `aria-disabled` and of the text that names it, and so does a story whose text is hidden from sight; `tools/check-contrast.mjs` and `e2e/stories/computed-styles.spec.ts` prove their contrast instead. Then restore it.
7. jsdom has no layout. With a browser, open each story of the build in the four themes (`/iframe.html?id=<story>&globals=theme:<light|dark|light-more|dark-more>`), and measure what tests cannot: size, colors, focus ring. Keep what must stay true in `e2e/stories/computed-styles.spec.ts`. See [sources](references/sources.md#in-a-browser).
8. Run `pnpm lint`, `pnpm lint:css`, `pnpm typecheck`, `pnpm test`, `pnpm build:storybook` and `pnpm test:stories`.
9. Record it in the feature document with the [entry](assets/feature-entry.md).

## Output Contract

The files created; each value with its token and source; the PO questions; the RED and GREEN counts; each check as `<command>: <observed result>`.

## References

- [sources](references/sources.md), [skeletons](assets/skeletons.md) and the [entry](assets/feature-entry.md).
- [ADR-0009](../../../docs/adr/0009-storybook-iconos-y-componentes.md) (Storybook and components), [ADR-0008](../../../docs/adr/0008-puertas-de-la-web.md) (gates), [ADR-0004](../../../docs/adr/0004-capas-y-datos.md) (layers).
