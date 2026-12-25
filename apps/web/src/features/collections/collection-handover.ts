// What a screen of the collections hands to the next one in memory, for this page only: never in the
// address, the history or the storage of the browser, because the name of a collection says something
// about its owner (ADR-0012). It is peeked when the screen mounts and cleared by an effect, so that React
// rendering a screen twice in development reads it twice.
import { useEffect, useState } from 'react';

/** What was just done with a collection, which the next screen says once. */
export type CollectionNotice =
  { readonly kind: 'saved' } | { readonly kind: 'deleted'; readonly name: string };

let notice: CollectionNotice | undefined;

/** The form calls it once it is done. */
export function handOverCollection(done: CollectionNotice): void {
  notice = done;
}

/** Whoever has read it calls it: a later visit does not say it again. */
export function clearCollectionNotice(): void {
  notice = undefined;
}

/**
 * What was just done, one render after `ready`, so that the live region is on the page before the
 * message goes in.
 */
export function useCollectionNotice(ready: boolean): CollectionNotice | undefined {
  const [arrived] = useState(notice);
  const [said, setSaid] = useState<CollectionNotice>();
  useEffect(clearCollectionNotice, []);
  useEffect(() => {
    if (ready) setSaid(arrived);
  }, [ready, arrived]);
  return said;
}
