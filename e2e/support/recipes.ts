import { expect, type APIRequestContext } from '@playwright/test';

import type { TestAccount } from './accounts';
import { API_URL, EMULATOR_SIGN_IN_URL } from './environment';

/** A PNG of 2 × 2 px, which the API turns into its own copies (ADR-0016). */
export const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEklEQVQImWM422p/ttWeAUIBAC4iBkV//c8lAAAAAElFTkSuQmCC',
  'base64',
);

/** The recipes of `account` through the API, as the form will save them. */
export async function recipesOf(request: APIRequestContext, { email, password }: TestAccount) {
  const signedIn = await request.post(EMULATOR_SIGN_IN_URL, {
    data: { email, password, returnSecureToken: true },
  });
  const { idToken } = (await signedIn.json()) as { idToken: string };
  const headers = { authorization: `Bearer ${idToken}` };
  return {
    async create(changes: object = {}): Promise<string> {
      const response = await request.post(`${API_URL}/recipes`, {
        headers,
        data: {
          title: 'Croquetas de jamón',
          ingredients: [
            {
              name: 'Pan de mi pueblo',
              quantity: 2,
              unit: 'unit',
              note: '',
              addedAllergens: ['milk'],
            },
          ],
          steps: ['Derrite la mantequilla.', 'Remueve.'],
          servings: 6,
          activeMinutes: 75,
          totalMinutes: 270,
          difficulty: 'hard',
          photoAlt: '',
          ...changes,
        },
      });
      expect(response.status()).toBe(201);
      return ((await response.json()) as { id: string }).id;
    },
    /** `known`: its one ingredient, if it is one of the list and not the bread of `create`. */
    async publish(id: string, known?: string): Promise<void> {
      const added = known === undefined ? ['milk'] : [];
      const response = await request.put(`${API_URL}/recipes/${id}/publication`, {
        headers,
        data: {
          allergensReviewed: true,
          ingredients: [
            {
              name: known ?? 'Pan de mi pueblo',
              note: '',
              savedAllergens: added,
              addedAllergens: added,
            },
          ],
        },
      });
      expect(response.status()).toBe(200);
    },
    async unpublish(id: string): Promise<void> {
      const response = await request.delete(`${API_URL}/recipes/${id}/publication`, { headers });
      expect(response.status()).toBe(204);
    },
    /** A new public collection with one recipe in it. */
    async collect({ name, recipe }: { name: string; recipe: string }): Promise<string> {
      const created = await request.post(`${API_URL}/collections`, {
        headers,
        data: { name, description: '', public: true },
      });
      expect(created.status()).toBe(201);
      const { id } = (await created.json()) as { id: string };
      await this.keep(recipe, id);
      return id;
    },
    async keep(recipe: string, collection: string): Promise<void> {
      const saved = await request.patch(`${API_URL}/recipes/${recipe}/collections`, {
        headers,
        data: { add: [collection], remove: [] },
      });
      expect(saved.status()).toBe(200);
    },
    async setPhoto(id: string): Promise<void> {
      const response = await request.put(`${API_URL}/recipes/${id}/photo`, {
        headers: { ...headers, 'content-type': 'image/png' },
        data: PHOTO,
      });
      expect(response.status()).toBe(200);
    },
  };
}
