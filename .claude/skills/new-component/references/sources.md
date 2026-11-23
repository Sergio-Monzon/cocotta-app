# Sources of a new component

## In the vault

The PO's vault is outside this repository. Read it, never edit it. Paths are relative to its root.

| Source | Path | What to take |
| --- | --- | --- |
| G2 sheets | `03-Marca/06_Guia_Marca_A/G2_Laminas_Producto.md` | § 0.2, the table of components, § 0.4 and § 0.5. Then search the component's Spanish name («enlace», «casilla»…) in every sheet that uses it |
| G2 board | `03-Marca/06_Guia_Marca_A/G2_Tablero.html` | The CSS class that draws it, such as `.btn` or `.lnk`, and the classes it combines with, such as `.tap`. A value there that is not a `var(--c-…)` is not decided: ask |
| G2 catalog | `03-Marca/06_Guia_Marca_A/G2/icu/catalogo_G2.json` | `messages.<key>.es-ES`, and `uso`, which says where the text goes |
| G1 | `03-Marca/06_Guia_Marca_A/G1_Fundamentos.md` | § 3 color, with § 3.4 states and § 3.5 focus; § 4 type; § 5 space and radii; § 6 motion; annex A, the contrast pairs |

A component may have no sheet of its own: the link's values are spread over § 0.2, § 0.5, the sheets that use it and the board.

## From the board to the tokens

| On the board | Token |
| --- | --- |
| `var(--c-brand-primary-text)` | `--cc-color-brand-primary-text`: the board's `--c-<name>` is `--cc-color-<name>` |
| `600 16px/20px`, the type of `.btn` | G1's role, `--cc-typography-button-*`, not another component's tokens such as `--cc-button-*` |
| `min-height: 44px` (`.tap`) | `--cc-size-touch-min` |
| `8px`, `14px` | `--cc-space-stack-sm`, `--cc-radius-control`: the same value in `tokens.css` |
| A padding or gap of `14px`, such as `.field` and `.opt` | `--cc-space-stack-md` (12): the PO's decision of 17/11/2026 (D-SPACING14), as the status took tokens instead of the board's values |
| `calc(24px*var(--e))`, a size that grows with the text | A token in `rem`, such as `--cc-checkbox-size` or `--cc-icon-size-md`. A fixed `px`, such as the switch's, does not grow |
| `min-height:48px` on `.field` | No fixed height: the content (line, padding and border) with `--cc-size-touch-min` as `min-height` (D-FIELDHEIGHT) |
| The border of a control on hover and pressed | `--cc-color-control-border-hover` and `-pressed`, the hover inside `@media (hover: hover)` (D-CONTROLSTATES) |
| `stroke-width="1.75"`, `text-underline-offset:3px` | `--cc-icon-stroke-width`, `--cc-link-underline-offset`: component tokens since the PO's decisions of 15/11/2026 |
| A value that only makes up for another, such as the 10 px of `.cbx`, the 15 px of `.opt.on` or the `margin-top:2px` of `.rdot` | A `calc()` of the tokens it comes from, or a layout that needs none: `(hit-min-height − checkbox.size) / 2`, `space.stack-lg` minus what the border gains, and the radio centered on one line of `body` |
| A pattern drawn with gradients, such as the allergen band's `.b-alg` | An asset: the board's drawing kept in the module, in the color token (`allergen.border`), with its sizes as the drawing's, like the coordinates of an icon. Decorative and `aria-hidden` |
| `border:1px`, a hairline such as the top of `.tabbar` | `--cc-border-width-hairline` (D-SMALLMEASURES) |
| A translucent color over another, such as `scrim.modal` behind a sheet | A contrast pair whose background is the layers from the top down, composited by `tools/check-contrast.mjs`; a pair that is not drawn in a theme names the themes where it is |
| A sheet or a dialog (`.sheetp`, `.dialog`), with `.backdrop` behind it | The native `<dialog>` with `showModal()`, its scrim as `::backdrop`, and `shared/ui/modal/use-modal.ts` for the focus. Its motion with `@starting-style` and discrete transitions of `display` and `overlay` |
| A value that rules what the script does, such as how long the toast lasts or how often the theme may change (D-ACCFLASH) | `shared/ui/tokens/read-token.ts`, which reads the token from the page; never a number in the code |
| The compact mode of G2 § 12 (`e` ≥ 1.5, `.x2` on the board) | `[data-text-scale='compact']` on the root, which the script before the first paint sets; a story sets it in `beforeEach` and removes it after |
| A value with no token | The closest token, a comment that says so, and a PO question. The link's underline offset went that way before it became a token |

## In this repository

| Source | Path |
| --- | --- |
| Every token, as CSS | `packages/tokens/dist/tokens.css`, after `pnpm tokens:build` |
| Tokens, explained | `packages/tokens/README.md` |
| Rules of the web | `.claude/rules/web.md` |
| Storybook, icons and components | `docs/adr/0009-storybook-iconos-y-componentes.md` |
| The gates | `docs/adr/0008-puertas-de-la-web.md` |
| Layers, and where `shared/ui` lives | `docs/adr/0004-capas-y-datos.md` |
| A new G2 contrast pair | Its line in `tools/check-contrast.mjs`, with its origin |

## The models

Each one has its tests in `apps/web/test/shared/ui/` at the same path.

| Component | Copy its way of |
| --- | --- |
| `shared/ui/atoms/icon/` | Decorative by default, named with `labelId` when alone; a typed map of names |
| `shared/ui/atoms/button/` | An interactive atom: variants, sizes, `values`, the focus ring and an inactive state that keeps the focus |
| `shared/ui/atoms/link/` | The first one made with this skill: `<a href>`, 44 px with `border-box`, a story on each surface, hover and pressed colors, and `external` for a link that leaves the app |
| `shared/ui/molecules/status/` | A molecule: atoms and text, live regions always mounted, a map of tones |
| `shared/ui/molecules/text-field/` | A form control: a label that is always its name, even out of sight; help and error tied with `aria-describedby`; the control states; an inactive state that keeps the focus |
| `shared/ui/atoms/checkbox/` | A control with a state: a `<button>` with an ARIA role, its whole row as the touch area, `checked` from the page and `onChange` for what a press asks |
| `shared/ui/molecules/switch/` | A touch area larger than its drawing, a name from a visible label with `aria-labelledby`, a border drawn by `::before`, and motion from the tokens, at 0 with reduced motion |
| `shared/ui/molecules/onboarding-options/` | A group with one stop of the Tab key and the arrows, as a native radio group, and a state that keeps the size of the card |
| `shared/ui/molecules/radio-group/` | Native radios in a `fieldset` named by its `legend` and described by its help, drawn with `appearance: none` and `::before`, with the focus ring round the row by `:has(:focus-visible)`: the browser gives the keys |
| `shared/ui/atoms/icon-button/` | A button with no visible text, named by its `Icon`, that hands its element to a `ref` so the page can give it the focus back |
| `shared/ui/atoms/allergen-tag/` | Kinds with their own props, each one read loosely to throw its code; a decorative pattern as an asset; a list of catalog names joined by `intl.formatList` |
| `shared/ui/molecules/tab-bar/` | A `<nav>` of links with `aria-current="page"`, the state drawn from that attribute, and labels hidden from sight in the compact mode, never from assistive technology |
| `shared/ui/molecules/dialog/` | A native modal `<dialog>`: the page owns `open`, Escape only asks; the focus on the option that changes nothing, or on the title when it scrolls; a jsdom stand-in for `showModal()` in `test/setup.ts` |
| `shared/ui/molecules/sheet/` | A pointer gesture: where it may start, its speed from a token, and its test in Chromium with the times written in the events; a modal whose focus starts on its title, unlike the dialog's |
| `shared/ui/molecules/toast/` | A live region mounted before its first text, a timer from a token, and Playwright's clock to test it |

## In a browser

Serve the build and open its stories one by one, with no Storybook interface around them:

```sh
pnpm build:storybook
node e2e/support/static-server.ts apps/web/storybook-static 6008
```

The server prints the address where it listens; with port 0, the system picks a free port. Then open `http://127.0.0.1:6008/iframe.html?id=atoms-<name>--<story>&viewMode=story&globals=theme:dark-more`. A screenshot fails if the browser pane is hidden. In that case, read `getComputedStyle` and `getBoundingClientRect` of the component in each theme. Stop the server when done. What must stay true, such as a color on hover or a height, goes into `e2e/stories/computed-styles.spec.ts`, which compares each computed value with its token in the four themes. Chromium draws a 1.5 px border as 1 px: add up what it draws, not the token. Add `;motion:reduce` to `globals` for reduced motion. A component that enters with motion, such as an overlay, has its stories finish that motion when they mount (`document.getAnimations()`), so that axe reads its final colors and not a frame of a fade; the motion itself is measured with `getAnimations()` right after the click that starts it.

axe skips the contrast of a control with `aria-disabled` and of the text that names it, and of text hidden from sight, such as the labels of the compact tab bar, so the proof of step 6 only fails the stories with visible, active text. The text of an inactive control is checked by `tools/check-contrast.mjs` and by the computed styles instead.
