import { ALLERGEN_IDS, DIFFICULTY_IDS } from '@cocotta/contracts';
import { useState } from 'react';

import { allergenNameId } from '../../shared/ui/atoms/allergen-tag/allergen-tag';
import { Button } from '../../shared/ui/atoms/button/button';
import { Checkbox } from '../../shared/ui/atoms/checkbox/checkbox';
import { CheckboxGroup } from '../../shared/ui/molecules/checkbox-group/checkbox-group';
import { RadioGroup } from '../../shared/ui/molecules/radio-group/radio-group';
import { Sheet } from '../../shared/ui/molecules/sheet/sheet';
import { DIFFICULTIES } from './recipe-facts';
import { SEARCH_TIMES, type RecipeFilters } from './recipe-search';

interface FiltersSheetProps {
  open: boolean;
  /** The ones that are on when it opens. */
  filters: RecipeFilters;
  onApply: (filters: RecipeFilters) => void;
  /** Closes it and changes nothing. */
  onClose: () => void;
}

const ANY_TIME = 'any';

/** `list` with `one` or without it, in the order of `all`. */
const withOne = <One,>(all: readonly One[], list: readonly One[], one: One, isIn: boolean) =>
  all.filter((other) => (other === one ? isIn : list.includes(other)));

/**
 * The filters of the search (b3 and b8 of M4). Nothing changes until «Ver recetas», which stays in sight:
 * whoever only changes the first one would not find it. The page gives it another `key` each time it
 * opens.
 */
export function FiltersSheet({ open, filters, onApply, onClose }: FiltersSheetProps) {
  const [maxMinutes, setMaxMinutes] = useState(filters.maxMinutes);
  const [difficulties, setDifficulties] = useState(filters.difficulties ?? []);
  const [excluded, setExcluded] = useState(filters.excludedAllergens ?? []);
  return (
    <Sheet
      open={open}
      titleId="buscar.filtros"
      onClose={onClose}
      pinnedActions
      actions={
        <Button
          size="detail"
          labelId="buscar.filtros.ver"
          onClick={() => {
            onApply({ maxMinutes, difficulties, excludedAllergens: excluded });
          }}
        />
      }
    >
      <RadioGroup<number | typeof ANY_TIME>
        legendId="buscar.filtros.tiempo"
        options={[
          { value: ANY_TIME, labelId: 'buscar.filtros.tiempo.cualquiera' },
          ...SEARCH_TIMES.map((n) => ({
            value: n,
            labelId: 'buscar.filtro.tiempo' as const,
            labelValues: { n },
          })),
        ]}
        value={maxMinutes ?? ANY_TIME}
        onChange={(value) => {
          setMaxMinutes(value === ANY_TIME ? undefined : value);
        }}
        columns
      />
      <CheckboxGroup legendId="buscar.filtros.dificultad" helpId="buscar.filtros.dificultad.ayuda">
        {DIFFICULTY_IDS.map((level) => (
          <Checkbox
            key={level}
            labelId={DIFFICULTIES[level].nameId}
            checked={difficulties.includes(level)}
            onChange={(checked) => {
              setDifficulties(withOne(DIFFICULTY_IDS, difficulties, level, checked));
            }}
          />
        ))}
      </CheckboxGroup>
      <CheckboxGroup legendId="buscar.filtros.alergenos" helpId="buscar.filtros.alergenos.ayuda">
        {ALLERGEN_IDS.map((allergen) => (
          <Checkbox
            key={allergen}
            labelId={allergenNameId(allergen)}
            // The name of the law, which few people use (WCAG 3.1.3).
            {...(allergen === 'nuts'
              ? { helpId: 'buscar.filtros.alergenos.frutos_de_cascara' as const }
              : {})}
            checked={excluded.includes(allergen)}
            onChange={(checked) => {
              setExcluded(withOne(ALLERGEN_IDS, excluded, allergen, checked));
            }}
          />
        ))}
      </CheckboxGroup>
      <Button
        variant="neutral"
        labelId="buscar.filtros.desmarcar"
        onClick={() => {
          setMaxMinutes(undefined);
          setDifficulties([]);
          setExcluded([]);
        }}
      />
    </Sheet>
  );
}
