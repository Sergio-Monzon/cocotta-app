import { RECIPE_LIMITS } from '@cocotta/domain';
import { useEffect, useId, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';
import { Button } from '../../shared/ui/atoms/button/button';
import { LinkButton } from '../../shared/ui/atoms/link-button/link-button';
import { Combobox, type ComboboxOption } from '../../shared/ui/molecules/combobox/combobox';
import { SelectField } from '../../shared/ui/molecules/select-field/select-field';
import { Sheet } from '../../shared/ui/molecules/sheet/sheet';
import { Status } from '../../shared/ui/molecules/status/status';
import { TextField } from '../../shared/ui/molecules/text-field/text-field';
import { unitNameId } from './ingredient-line';
import styles from './ingredient-sheet.module.css';
import {
  foundName,
  namedBy,
  newKey,
  quantityError,
  quantityOf,
  type DraftIngredient,
  type FoundIngredient,
  type QuantityErrorId,
  type Unit,
} from './recipe-draft';

/** How long it waits after the last letter before it asks the API, in ms. */
const SEARCH_DELAY = 200;

/** In the order of D-INGLINE. */
const UNITS: readonly Unit[] = [
  'g',
  'kg',
  'ml',
  'l',
  'tablespoon',
  'teaspoon',
  'cup',
  'unit',
  'clove',
  'pinch',
  'to_taste',
];

/** Finds what a person writes in the curated list, or gives nothing if it failed. */
export type SearchIngredients = (text: string) => Promise<readonly FoundIngredient[] | undefined>;

/** What the list knows about the ingredient that was chosen. */
type Chosen = Pick<DraftIngredient, 'name' | 'linked' | 'contains' | 'mayContain'>;

type Search =
  | { readonly status: 'idle' | 'searching' | 'failed' }
  /** `text` is what was asked: the list stays while the answer to the next letter arrives. */
  | { readonly status: 'found'; readonly text: string; readonly found: readonly FoundIngredient[] };

interface IngredientSheetProps {
  open: boolean;
  /** The ingredient to change; without one, the sheet adds one. */
  editing?: DraftIngredient | undefined;
  search: SearchIngredients;
  /** Receives the ingredient, and whether the person goes on to look for another one. */
  onSave: (ingredient: DraftIngredient, another: boolean) => void;
  onClose: () => void;
}

/**
 * The sheet that adds an ingredient or changes one (G2 § 16, rc10 and rc11): first, which one, with
 * the search of the curated list; then, how much. What is not in the list can be used as it is
 * written, and its author can say its allergens in the form. A text that names an ingredient of the
 * list is that ingredient (D-ALLERGENLOCK).
 *
 * What an ingredient has is in its name, because its allergens come out of it and never out of its note:
 * «pan con nueces» is an ingredient of its own. «Cambiar» goes back to the search with the name written,
 * to complete it, and keeps the rest (T6e of M4). The page gives the sheet another `key` each time it
 * opens.
 */
export function IngredientSheet({ open, editing, search, onSave, onClose }: IngredientSheetProps) {
  const [chosen, setChosen] = useState<Chosen | undefined>(editing);
  const [text, setText] = useState('');
  const [quantity, setQuantity] = useState(() => written(editing?.quantity ?? null));
  const [unit, setUnit] = useState<Unit | ''>(editing?.unit ?? '');
  const [note, setNote] = useState(editing?.note ?? '');
  const [errorId, setErrorId] = useState<QuantityErrorId>();
  const [changing, setChanging] = useState(false);
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const opened = useRef(false);

  // The focus follows the step: the sheet takes it to its title when it opens, and from then on each
  // step takes it to its first field, after what is written there. Back from «Cambiar», it goes to the
  // title, which says the new name, and the rest is written already.
  const step = chosen === undefined ? 'search' : 'amount';
  useEffect(() => {
    if (!opened.current) {
      opened.current = true;
      return;
    }
    if (step === 'amount' && changing) {
      title.current?.focus();
      return;
    }
    const field = content.current?.querySelector('input');
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
  }, [step, changing]);

  const name = asTitle(chosen?.name ?? '');

  function save(another: boolean) {
    if (chosen === undefined) return;
    const amount = unit === 'to_taste' ? null : quantityOf(quantity);
    const wrong = quantityError(amount, unit === '' ? null : unit);
    setErrorId(wrong);
    if (wrong !== undefined) {
      content.current?.querySelector('input')?.focus();
      return;
    }
    onSave(
      {
        ...chosen,
        key: editing?.key ?? newKey(),
        quantity: amount,
        unit: unit === '' ? null : unit,
        note: note.trim(),
        // Still one that the list does not know, or the same one: what the person said of it stays.
        // One that the list knows takes nothing that was said of another.
        addedAllergens:
          !chosen.linked || chosen.name === editing?.name ? (editing?.addedAllergens ?? []) : [],
      },
      another,
    );
  }

  const searchTitleId = changing ? 'ingrediente.cambiar.titulo' : 'ingrediente.anadir';
  return (
    <Sheet
      open={open}
      // The sentence of an ingredient alone is its name.
      titleId={chosen !== undefined ? 'ingrediente.linea' : searchTitleId}
      titleValues={{ forma: 'solo', ingrediente: name, cantidad: '', unidad: '' }}
      titleRef={title}
      titleElementId={titleId}
      onClose={onClose}
      actions={
        chosen !== undefined && (
          <>
            <Button
              size="detail"
              labelId="ingrediente.guardar"
              values={{ modo: editing === undefined ? 'nuevo' : 'editar' }}
              onClick={() => {
                save(false);
              }}
            />
            {editing === undefined && (
              <Button
                variant="neutral"
                labelId="ingrediente.guardar.otro"
                onClick={() => {
                  save(true);
                }}
              />
            )}
          </>
        )
      }
    >
      <div ref={content} className={styles.content}>
        {chosen === undefined ? (
          <IngredientSearch text={text} onText={setText} search={search} onChoose={setChosen} />
        ) : (
          <>
            <div className={styles.change}>
              <LinkButton
                labelId="ingrediente.cambiar"
                nameId="ingrediente.cambiar.a11y"
                values={{ ingrediente: name }}
                onClick={() => {
                  setText(chosen.name);
                  setChanging(true);
                  setChosen(undefined);
                }}
              />
            </div>
            <div className={styles.columns}>
              <TextField
                kind="decimal"
                labelId="ingrediente.cantidad"
                value={quantity}
                onChange={setQuantity}
                // «Al gusto» takes no quantity.
                inactive={unit === 'to_taste'}
                // It takes the focus as soon as one is chosen, and nothing else would say which.
                aria-describedby={titleId}
                {...(errorId === undefined ? {} : { errorId })}
              />
              <SelectField
                labelId="ingrediente.unidad"
                value={unit}
                onChange={(next) => {
                  setUnit(next);
                  if (next === 'to_taste') setQuantity('');
                  setErrorId(undefined);
                }}
                options={[
                  { value: '', labelId: 'ingrediente.unidad.ninguna' },
                  ...UNITS.map((value) => ({
                    value,
                    labelId: unitNameId(value),
                    labelValues: { n: quantityOf(quantity) ?? 1 },
                  })),
                ]}
              />
            </div>
            <TextField
              labelId="ingrediente.nota"
              // Only for one of the list: the allergens of any other are not known yet, and the search
              // for recipes without some already leaves it out.
              {...(chosen.linked ? { helpId: 'ingrediente.nota.ayuda' } : {})}
              value={note}
              onChange={setNote}
              maxLength={RECIPE_LIMITS.ingredientNote}
            />
          </>
        )}
      </div>
    </Sheet>
  );
}

/** A name alone starts like any title, also «leche», which is written as inside a sentence. */
function asTitle(name: string): string {
  return name.charAt(0).toLocaleUpperCase('es') + name.slice(1);
}

/** A quantity as a person writes it, with a comma. */
function written(quantity: number | null): string {
  return quantity === null ? '' : String(quantity).replace('.', ',');
}

interface IngredientSearchProps {
  text: string;
  onText: (text: string) => void;
  search: SearchIngredients;
  onChoose: (chosen: Chosen) => void;
}

/** What to say about the search, under its field. */
const NOTICES = {
  searching: { tone: 'info', textId: 'ingrediente.buscando' },
  failed: { tone: 'error', textId: 'ingrediente.buscar.error' },
} as const satisfies Record<string, { tone: 'info' | 'error'; textId: MessageId }>;

function IngredientSearch({ text, onText, search, onChoose }: IngredientSearchProps) {
  const intl = useIntl();
  const [state, setState] = useState<Search>({ status: 'idle' });
  const name = text.trim();

  useEffect(() => {
    if (name === '') {
      setState({ status: 'idle' });
      return undefined;
    }
    // Only the last answer counts: an earlier one can arrive after it.
    let current = true;
    setState((now) => (now.status === 'found' ? now : { status: 'searching' }));
    const timer = setTimeout(() => {
      void search(name).then((found) => {
        if (current)
          setState(
            found === undefined ? { status: 'failed' } : { status: 'found', text: name, found },
          );
      });
    }, SEARCH_DELAY);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [name, search]);

  const found = name !== '' && state.status === 'found' ? state.found : [];
  // As it is only once the list has answered: until then, nobody knows whether the list has it. And
  // never when the list has it by that name, because nothing can hide what it contains.
  const settled = state.status === 'failed' || (state.status === 'found' && state.text === name);
  const asItIs = name !== '' && settled && namedBy(name, found) === undefined;
  const options: ComboboxOption[] = found.map((ingredient) => ({
    key: ingredient.name,
    text: ingredient.name,
    note:
      ingredient.matchedName === null
        ? undefined
        : intl.formatMessage({ id: 'ingrediente.tambien' }, { nombre: ingredient.matchedName }),
  }));
  if (asItIs) {
    options.push({
      key: 'as-it-is',
      text: intl.formatMessage({ id: 'ingrediente.usar' }, { texto: name }),
      note: intl.formatMessage({ id: 'ingrediente.usar.nota' }),
    });
  }
  const notice =
    state.status === 'searching' || state.status === 'failed' ? NOTICES[state.status] : undefined;

  return (
    <>
      <Combobox
        labelId="ingrediente.campo"
        value={text}
        onChange={onText}
        maxLength={RECIPE_LIMITS.ingredientName}
        options={options}
        announcement={
          name !== '' && state.status === 'found' && state.text === name
            ? intl.formatMessage({ id: 'ingrediente.resultados.a11y' }, { n: found.length })
            : ''
        }
        onChoose={(index) => {
          const ingredient = found[index];
          onChoose(
            ingredient === undefined
              ? { name, linked: false, contains: [], mayContain: [] }
              : {
                  name: foundName(ingredient),
                  linked: true,
                  contains: ingredient.contains,
                  mayContain: ingredient.mayContain,
                },
          );
        }}
      />
      <Status tone={notice?.tone ?? 'info'}>
        {notice !== undefined && <FormattedMessage id={notice.textId} />}
      </Status>
    </>
  );
}
