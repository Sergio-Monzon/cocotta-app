// The copy of the recipe that someone is cooking (ADR-0020 § 4): a change of its author never moves the
// steps under their hands, and the page can load again without the network. It is taken when cooking
// starts and goes away on leaving, or with the session. `sessionStorage` also throws it away with the tab.
//
// A browser without storage, or with it full, only loses the copy: nothing here ever fails.
import { z } from 'zod';

const KEY = 'cocotta.cooking';

const copySchema = z.object({
  id: z.string(),
  /** Who is cooking, as it may be a private recipe: `null` without a session. */
  account: z.string().nullable(),
  title: z.string(),
  steps: z.array(z.string()).min(1),
});

/** A recipe being cooked. There is one at most in each tab. */
export type CookCopy = Readonly<z.infer<typeof copySchema>>;

/** The copy of that recipe for that person, if this tab has it. */
export function copyOf(id: string, account: string | null): CookCopy | undefined {
  try {
    const { data } = copySchema.safeParse(JSON.parse(sessionStorage.getItem(KEY) ?? 'null'));
    return data?.id === id && data.account === account ? data : undefined;
  } catch {
    return undefined;
  }
}

export function keepCopy(copy: CookCopy): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(copy));
  } catch {
    // No storage, or no room in it.
  }
}

/** Nobody is cooking any more in this tab, or their session has ended. */
export function forgetCopy(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // No storage, so no copy either.
  }
}
