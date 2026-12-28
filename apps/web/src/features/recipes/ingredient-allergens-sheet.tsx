import { ALLERGENS } from '@cocotta/domain';
import { useState } from 'react';

import { allergenNameId } from '../../shared/ui/atoms/allergen-tag/allergen-tag';
import { Button } from '../../shared/ui/atoms/button/button';
import { Checkbox } from '../../shared/ui/atoms/checkbox/checkbox';
import { Sheet } from '../../shared/ui/molecules/sheet/sheet';
import styles from './ingredient-allergens-sheet.module.css';
import type { Allergen, DraftIngredient } from './recipe-draft';

interface IngredientAllergensSheetProps {
  open: boolean;
  ingredient: DraftIngredient;
  onSave: (allergens: Allergen[]) => void;
  /** Closes it and changes nothing. */
  onClose: () => void;
}

/**
 * The sheet where the author says which allergens has one ingredient that the list does not know
 * (D-INGALLERGENS). Nothing changes until they save it. The page gives it another `key` each time it
 * opens.
 */
export function IngredientAllergensSheet({
  open,
  ingredient,
  onSave,
  onClose,
}: IngredientAllergensSheetProps) {
  const [marked, setMarked] = useState(ingredient.addedAllergens);
  return (
    <Sheet
      open={open}
      titleId="ingrediente.alergenos.titulo"
      titleValues={{ ingrediente: ingredient.name }}
      descriptionId="ingrediente.alergenos.ayuda"
      onClose={onClose}
      actions={
        <Button
          size="detail"
          labelId="ingrediente.alergenos.guardar"
          onClick={() => {
            onSave([...marked]);
          }}
        />
      }
    >
      <div className={styles.boxes}>
        {ALLERGENS.map((allergen) => (
          <Checkbox
            key={allergen}
            labelId={allergenNameId(allergen)}
            checked={marked.includes(allergen)}
            onChange={(checked) => {
              setMarked(
                ALLERGENS.filter((one) => (one === allergen ? checked : marked.includes(one))),
              );
            }}
          />
        ))}
      </div>
    </Sheet>
  );
}
