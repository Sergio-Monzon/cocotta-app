# Sources of a new component

## In the vault

The PO's vault is outside this repository. Read it, never edit it. Paths are relative to its root.

| Source | Path | What to take |
| --- | --- | --- |
| G2 sheets | `03-Marca/06_Guia_Marca_A/G2_Laminas_Producto.md` | § 0.2, the table of components, § 0.4 and § 0.5. Then search the component's Spanish name («enlace», «casilla»…) in every sheet that uses it |
| G2 board | `03-Marca/06_Guia_Marca_A/G2_Tablero.html` | The CSS class that draws it, such as `.btn` or `.lnk`. A value there that is not a `var(--c-…)` is not decided: ask |
| G2 catalog | `03-Marca/06_Guia_Marca_A/G2/icu/catalogo_G2.json` | `messages.<key>.es-ES`, and `uso`, which says where the text goes |
| G1 | `03-Marca/06_Guia_Marca_A/G1_Fundamentos.md` | § 3 color, with § 3.4 states and § 3.5 focus; § 4 type; § 5 space and radii; § 6 motion; annex A, the contrast pairs |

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
| `shared/ui/molecules/status/` | A molecule: atoms and text, live regions always mounted, a map of tones |
