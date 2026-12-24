import { RECIPE_SEARCH_MAX_LENGTH } from '@cocotta/contracts';
import { useLayoutEffect, useRef, useState } from 'react';
import { FormattedMessage, useIntl, type IntlShape } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';
import { allergenNameId } from '../../shared/ui/atoms/allergen-tag/allergen-tag';
import { Button } from '../../shared/ui/atoms/button/button';
import { FilterChip } from '../../shared/ui/atoms/filter-chip/filter-chip';
import { Status } from '../../shared/ui/molecules/status/status';
import { TextField } from '../../shared/ui/molecules/text-field/text-field';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { FiltersSheet } from './filters-sheet';
import { DIFFICULTIES } from './recipe-facts';
import { RecipePagesView } from './recipe-pages-view';
import type { RecipeFilters, RecipeSearch } from './recipe-search';
import styles from './search-view.module.css';
import type { RecipePages } from './use-recipe-pages';

interface SearchViewProps {
  /** What the recipes on screen answer to. */
  search: RecipeSearch;
  pages: RecipePages;
  onSearch: (search: RecipeSearch) => void;
}

/** A filter that is on, and the filters that are left without it. */
interface FilterOn {
  readonly key: string;
  readonly labelId: MessageId;
  readonly values?: Record<string, string | number>;
  readonly rest: RecipeFilters;
}

/** The filters that are on, in the order of their sheet. */
function filtersOn(filters: RecipeFilters, intl: IntlShape): readonly FilterOn[] {
  const { maxMinutes, difficulties = [], excludedAllergens = [] } = filters;
  return [
    ...(maxMinutes === undefined
      ? []
      : [
          {
            key: 'time',
            labelId: 'buscar.filtro.tiempo' as const,
            values: { n: maxMinutes },
            rest: { ...filters, maxMinutes: undefined },
          },
        ]),
    ...difficulties.map((level) => ({
      key: level,
      labelId: DIFFICULTIES[level].nameId,
      rest: { ...filters, difficulties: difficulties.filter((one) => one !== level) },
    })),
    ...excludedAllergens.map((allergen) => ({
      key: allergen,
      labelId: 'buscar.filtro.alergeno' as const,
      values: { alergeno: intl.formatMessage({ id: allergenNameId(allergen) }) },
      rest: {
        ...filters,
        excludedAllergens: excludedAllergens.filter((one) => one !== allergen),
      },
    })),
  ];
}

/** Without the parts that ask for nothing. */
function searchOf(
  text: string,
  { maxMinutes, difficulties = [], excludedAllergens = [] }: RecipeFilters,
): RecipeSearch {
  return {
    ...(text === '' ? {} : { text }),
    ...(maxMinutes === undefined ? {} : { maxMinutes }),
    ...(difficulties.length === 0 ? {} : { difficulties }),
    ...(excludedAllergens.length === 0 ? {} : { excludedAllergens }),
  };
}

/**
 * «Buscar» (b1 to b8 of M4). It searches when the person sends it, never with each letter, and the text
 * and the filters all count at once. Whatever starts a search takes also what is written, so that the
 * field never says one thing and the list another.
 */
export function SearchView({ search, pages, onSearch }: SearchViewProps) {
  const intl = useIntl();
  const { text = '', ...filters } = search;
  const [written, setWritten] = useState(text);
  // The search can change outside the field: the tab of this screen starts it again.
  const [searched, setSearched] = useState(text);
  if (searched !== text) {
    setSearched(text);
    setWritten(text);
  }
  const [sheet, setSheet] = useState({ open: false, times: 0 });
  const send = useRef<HTMLButtonElement>(null);
  const openFilters = useRef<HTMLButtonElement>(null);
  const chips = useRef<HTMLUListElement>(null);
  const removed = useRef<number>(undefined);
  // The one that went away had the focus: it goes to the next one, or to the one before.
  useLayoutEffect(() => {
    const place = removed.current;
    if (place === undefined) return;
    removed.current = undefined;
    const left = chips.current?.querySelectorAll('button');
    (left?.[place] ?? left?.[place - 1] ?? openFilters.current)?.focus();
  });

  const ask = (next: RecipeFilters) => {
    // Some keyboards write past the limit of the field while they compose a word.
    onSearch(searchOf(written.trim().slice(0, RECIPE_SEARCH_MAX_LENGTH), next));
  };
  const on = filtersOn(filters, intl);
  const { recipes, status, total } = pages;
  const some = recipes.length > 0;
  const none = status === 'ready' && !some;
  return (
    <div className={styles.screen}>
      <ScreenTitle>
        <FormattedMessage id="buscar.titulo" />
      </ScreenTitle>
      <form
        role="search"
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          ask(filters);
        }}
      >
        <div className={styles.field}>
          <TextField
            labelId="buscar.campo"
            kind="search"
            maxLength={RECIPE_SEARCH_MAX_LENGTH}
            value={written}
            onChange={setWritten}
          />
        </div>
        <div className={styles.send}>
          <Button ref={send} type="submit" size="detail" labelId="buscar.enviar" />
        </div>
      </form>
      <div className={styles.head}>
        {/* On the page before its text, so that each one is announced. */}
        <div role="status" className={styles.countPlace}>
          {status === 'loading' && !some && (
            <p className={styles.count}>
              <FormattedMessage id="buscar.buscando" />
            </p>
          )}
          {total !== undefined && (
            <h2 className={styles.count}>
              <FormattedMessage
                id={text === '' ? 'buscar.cuantas' : 'buscar.cuantas.con_texto'}
                values={{ n: total, texto: text }}
              />
            </h2>
          )}
        </div>
        <div className={styles.send}>
          <Button
            ref={openFilters}
            variant="secondary"
            icon="sliders-horizontal"
            labelId="buscar.filtros.abrir"
            values={{ n: on.length }}
            onClick={() => {
              setSheet(({ times }) => ({ open: true, times: times + 1 }));
            }}
          />
        </div>
      </div>
      {on.length > 0 && (
        <ul ref={chips} className={styles.chips}>
          {on.map(({ key, labelId, values, rest }, place) => (
            <li key={key}>
              <FilterChip
                labelId={labelId}
                values={values}
                onRemove={() => {
                  removed.current = place;
                  ask(rest);
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <div>
        <div className={some && filters.excludedAllergens ? styles.before : undefined}>
          <Status tone="info">
            {some && filters.excludedAllergens && <FormattedMessage id="buscar.aviso_alergenos" />}
          </Status>
        </div>
        <div role="status">
          {none && (
            <p className={styles.lead}>
              <FormattedMessage id={whyNone(text !== '', on.length > 0)} values={{ texto: text }} />
            </p>
          )}
        </div>
        <RecipePagesView pages={pages} byline waitingSaid afterRetry={send} />
      </div>
      <FiltersSheet
        key={sheet.times}
        open={sheet.open}
        filters={filters}
        onClose={() => {
          setSheet({ ...sheet, open: false });
        }}
        onApply={(next) => {
          setSheet({ ...sheet, open: false });
          ask(next);
        }}
      />
    </div>
  );
}

/** b5: what the person can change. Nobody has published anything if there is nothing to change. */
function whyNone(withText: boolean, withFilters: boolean): MessageId {
  if (withText) return withFilters ? 'buscar.sin_resultados.todo' : 'buscar.sin_resultados.texto';
  return withFilters ? 'buscar.sin_resultados.filtros' : 'explorar.vacia.titulo';
}
