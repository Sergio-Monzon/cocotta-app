// Linted by `lint:control` as if it were a web component: every text that a person sees comes from
// the ICU catalog, `apps/web/src/shared/i18n/es-ES.json` (ADR-0008).
import { FormattedMessage } from 'react-intl';

function Field({ label }: { label: string }) {
  return <span>{label}</span>;
}

export const text = <p>Hola</p>; // lint-control: formatjs/no-literal-string-in-jsx
export const expression = <p>{'Hola'}</p>; // lint-control: formatjs/no-literal-string-in-jsx
export const template = <p>{`Hola`}</p>; // lint-control: formatjs/no-literal-string-in-jsx
export const either = (ok: boolean) => <p>{ok ? 'Hecho' : 'Error'}</p>; // lint-control: formatjs/no-literal-string-in-jsx
export const ariaLabel = <input aria-label="Buscar" />; // lint-control: formatjs/no-literal-string-in-jsx
export const title = <input title="Buscar" />; // lint-control: formatjs/no-literal-string-in-jsx
export const placeholder = <input placeholder="Tomate" />; // lint-control: formatjs/no-literal-string-in-jsx
export const alt = <img alt="Una receta" src="/receta.png" />; // lint-control: formatjs/no-literal-string-in-jsx
export const prop = <Field label="Nombre" />; // lint-control: formatjs/no-literal-string-in-jsx

// What a person does not read, and what comes from the catalog.
export const fromCatalog = (
  <p role="status" className="status" data-state="ok">
    <FormattedMessage id="app.name" />
  </p>
);
