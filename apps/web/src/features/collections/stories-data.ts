import type { CollectionResponse } from '@cocotta/contracts';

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
