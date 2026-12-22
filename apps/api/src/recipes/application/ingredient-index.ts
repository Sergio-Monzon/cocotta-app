import type { FoundIngredient } from './ports/ingredient-catalog.js';

/**
 * How much a name has to look like the text to be offered for a typing mistake, from 0 to 1: the
 * default of `pg_trgm`. At 0.3, «manteca» still offers Mantequilla, which has milk and is what that
 * word means in Argentina.
 */
const LOOKS_LIKE_IT = 0.3;

/** An ingredient of the list, by one of its names. */
export interface NamedIngredient extends Omit<FoundIngredient, 'matchedName'> {
  /** The id of the ingredient, the same for all of its names. */
  readonly id: string;
  /** This name, as it is shown, and its `ingredientKey`. */
  readonly oneName: string;
  readonly key: string;
}

interface Entry {
  readonly named: NamedIngredient;
  readonly isOwnName: boolean;
}

/** Some words in a row of a key: «pan de molde» is also «pan», «de molde»… */
interface Run {
  /** Which name it is of, by its place in the list. */
  readonly of: number;
  readonly size: number;
}

interface Fit {
  readonly entry: Entry;
  /** 0: that very name. 1: it starts with the text. 2: a later word does. 3: it only looks like it. */
  readonly place: number;
  readonly likeness: number;
}

/** The groups of three letters of a text, word by word, as `pg_trgm` makes them: «  pan » for «pan». */
function trigramsOf(words: readonly string[]): Set<string> {
  const all = new Set<string>();
  for (const word of words) {
    const padded = `  ${word} `;
    for (let at = 0; at + 3 <= padded.length; at += 1) all.add(padded.slice(at, at + 3));
  }
  return all;
}

const wordsOf = (key: string) => key.split(/[^\p{L}\p{N}]+/u).filter((word) => word !== '');

function runsOf(key: string): Set<string>[] {
  const words = wordsOf(key);
  return words.flatMap((_, from) =>
    words.slice(from).map((__, more) => trigramsOf(words.slice(from, from + more + 1))),
  );
}

function placeOf(text: string, key: string): number {
  if (key === text) return 0;
  if (key.startsWith(text)) return 1;
  return ` ${key}`.includes(` ${text}`) ? 2 : 3;
}

/** Negative if `a` goes first. The shortest name first, and then in order, only to break a tie. */
function byName(a: Fit, b: Fit): number {
  const [one, another] = [a.entry.named.key, b.entry.named.key];
  return one.length - another.length || (one < another ? -1 : 1);
}

const ownFirst = (a: Fit, b: Fit) => Number(b.entry.isOwnName) - Number(a.entry.isOwnName);

/** Which name an ingredient comes by: its own one, if it fits as well as another. */
const byBestName = (a: Fit, b: Fit) =>
  a.place - b.place || ownFirst(a, b) || b.likeness - a.likeness || byName(a, b);

/**
 * In which order the ingredients go. What is called so goes before what is also called so, but for a
 * typing mistake, where the closest name goes first and being its own one only breaks a tie.
 */
const byOrder = (a: Fit, b: Fit) =>
  a.place - b.place ||
  (a.place < 3 ? ownFirst(a, b) : 0) ||
  b.likeness - a.likeness ||
  ownFirst(a, b) ||
  byName(a, b);

/**
 * The curated list in memory, ready to be searched as a person writes (TEC-1 and TEC-2). It takes no
 * time of the database: with thousands of names, some searches at once kept the one of the demo busy
 * for seconds (the review of M3).
 */
export class IngredientIndex {
  private readonly entries: readonly Entry[];
  private readonly runs: Run[] = [];
  /** The runs that have each trigram, so that a search only looks at the ones that share something. */
  private readonly runsWith = new Map<string, number[]>();

  constructor(names: readonly NamedIngredient[]) {
    this.entries = names.map((named) => ({
      named,
      isOwnName: named.oneName === named.name,
    }));
    for (const [of, { key }] of names.entries()) {
      for (const trigrams of runsOf(key)) {
        const run = this.runs.push({ of, size: trigrams.size }) - 1;
        for (const trigram of trigrams) {
          const others = this.runsWith.get(trigram);
          if (others === undefined) this.runsWith.set(trigram, [run]);
          else others.push(run);
        }
      }
    }
  }

  /** The ingredients whose names fit `key`, as `IngredientCatalog.search` says. */
  search(key: string, limit: number): FoundIngredient[] {
    const likeness = this.likenessOf(trigramsOf(wordsOf(key)));
    const best = new Map<string, Fit>();
    for (const [at, entry] of this.entries.entries()) {
      const fit = {
        entry,
        place: placeOf(key, entry.named.key),
        likeness: likeness.get(at) ?? 0,
      };
      if (fit.place === 3 && fit.likeness < LOOKS_LIKE_IT) continue;
      const other = best.get(entry.named.id);
      if (other === undefined || byBestName(fit, other) < 0) best.set(entry.named.id, fit);
    }
    return [...best.values()]
      .sort(byOrder)
      .slice(0, limit)
      .map(({ entry: { named, isOwnName } }) => ({
        name: named.name,
        matchedName: isOwnName ? null : named.oneName,
        contains: named.contains,
        mayContain: named.mayContain,
      }));
  }

  /**
   * How much each name looks like a text, by its place in the list: how many trigrams the text and a run
   * of its words share, of all the ones that both have, for the best of its runs. It is the
   * `strict_word_similarity` of `pg_trgm`, whose run of every word is its `similarity`.
   */
  private likenessOf(text: ReadonlySet<string>): Map<number, number> {
    const shared = new Map<number, number>();
    for (const trigram of text) {
      for (const run of this.runsWith.get(trigram) ?? [])
        shared.set(run, (shared.get(run) ?? 0) + 1);
    }
    const best = new Map<number, number>();
    for (const [at, count] of shared) {
      const { of, size } = this.runs[at] ?? { of: -1, size: 0 };
      const likeness = count / (text.size + size - count);
      if (likeness > (best.get(of) ?? 0)) best.set(of, likeness);
    }
    return best;
  }
}
