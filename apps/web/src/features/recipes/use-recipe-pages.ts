import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import type { RecipeSearch } from './recipe-search';
import {
  loadPublicRecipes,
  searchPublicRecipes,
  type PublicRecipePage,
  type PublicRecipeSummary,
} from './recipes';
import { usePages, type MorePages } from './use-pages';

/** A list of public recipes that comes page by page, as a screen shows it. */
export interface RecipePages extends MorePages {
  /** The ones that have arrived, the last one published first. */
  readonly recipes: readonly PublicRecipeSummary[];
  /** How many there are in every page. Only of a search, once its first page arrives. */
  readonly total?: number | undefined;
}

/** Which recipes a list has: those that the parts that are there choose, or those of a search. */
interface Query {
  /** Only those of this alias. */
  readonly alias?: string | undefined;
  /** Only those of the public collection with this id. */
  readonly collection?: string | undefined;
  /** Only those ready in these minutes or fewer. */
  readonly maxMinutes?: number | undefined;
  readonly search?: RecipeSearch | undefined;
  /** Another number asks for the same recipes again from the start. */
  readonly attempt?: number | undefined;
}

interface Options extends Query {
  readonly client: ApiClient;
  readonly reportError?: ReportHandledError | undefined;
  /** Whether whoever comes back to the page comes back to this list. */
  readonly returning?: boolean;
}

/** The public recipes that `query` chooses. */
export function useRecipePages({ client, reportError, returning, ...query }: Options): RecipePages {
  const { alias, collection, maxMinutes, search } = query;
  const { recipes, last, status, onMore, onRetry } = usePages<
    PublicRecipeSummary,
    PublicRecipePage & { readonly total?: number }
  >(
    JSON.stringify(query),
    (after) =>
      search === undefined
        ? loadPublicRecipes({ client, reportError }, { after, alias, collection, maxMinutes })
        : searchPublicRecipes(
            { client, reportError },
            { ...search, ...(after === undefined ? {} : { after }) },
          ),
    returning,
  );
  return { recipes, total: last?.total, status, onMore, onRetry };
}
