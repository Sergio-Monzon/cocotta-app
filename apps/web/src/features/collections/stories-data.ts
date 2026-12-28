import type { CollectionResponse } from '@cocotta/contracts';

import type { Covers } from './cover-sheet';

/** A drawing inside the address itself, so that the stories ask no one for a photo. */
const DRAWING =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"%3E%3Crect width="30" height="20" fill="peru"/%3E%3C/svg%3E';

/** The collection of the stories (c7 of M4), with one recipe of each kind. */
export const DINNERS: CollectionResponse = {
  id: '1',
  name: 'Cenas rápidas',
  description: '',
  public: false,
  recipeCount: 3,
  recipes: [
    {
      id: 'pollo',
      recipe: {
        title: 'Pollo con quinoa y brócoli',
        alias: 'dani_fogones',
        totalMinutes: 25,
        difficulty: 'easy',
        photo: DRAWING,
        allergens: { status: 'declared', allergens: ['gluten', 'soybeans'] },
        unknownIngredients: 0,
        own: false,
        published: true,
      },
    },
    {
      id: 'pizza',
      recipe: {
        title: 'Pizza casera de beicon',
        alias: 'marta_cocina',
        totalMinutes: 50,
        difficulty: 'easy',
        photo: null,
        allergens: { status: 'declared', allergens: ['gluten', 'milk'] },
        unknownIngredients: 1,
        own: true,
        published: false,
      },
    },
    { id: 'gone', recipe: null },
  ],
  next: null,
};

/** A photo of a single color, for what is drawn over it. */
const plain = (color: string) => DRAWING.replace('peru', color);

/** The recipes that can represent a collection (T7i), over light and dark photos, and more to come. */
export const COVERS: Covers = {
  recipes: [
    { id: 'tarta', title: 'Tarta de queso tostada', alias: 'marta_cocina', photo: plain('white') },
    { id: 'uno', title: 'Croquetas', alias: 'marta_cocina', photo: plain('black') },
    { id: 'dos', title: 'Croquetas', alias: null, photo: DRAWING },
    {
      id: 'arroz',
      title: 'Arroz al horno con garbanzos, morcilla, tomate y patata',
      alias: 'dani_fogones',
      photo: plain('olive'),
    },
  ],
  status: 'ready',
  onMore: () => undefined,
  onRetry: () => undefined,
};
