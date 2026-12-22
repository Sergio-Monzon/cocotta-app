import { normalizeText } from '../text/normalize.js';

/**
 * What has no shape and changes nothing that a person sees: control characters that are not a space,
 * such as NUL, which Postgres refuses; soft hyphens and zero-width spaces, which come with a text
 * copied from a page; and marks of direction. The joiners stay, because some emojis need them.
 */
const UNSEEN = /[^\P{Cc}\s]+|[\u00AD\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]+/gu;

/** A text with nothing to see, such as joiners with nothing to join. */
const NOTHING_TO_SEE = /^[\s\p{Default_Ignorable_Code_Point}]*$/u;

/** The length of a text as a person counts it, more or less: an emoji is one and not two. */
export function lengthOf(text: string): number {
  return Array.from(text).length;
}

/** A text of one line: accents in one form, no characters that nobody sees and single spaces. */
export function tidyLine(text: string): string {
  const tidy = normalizeText(text.replace(UNSEEN, ''), 'NFC').replace(/\s+/gu, ' ').trim();
  return NOTHING_TO_SEE.test(tidy) ? '' : tidy;
}

/** A text with paragraphs: each line tidy, and one empty line in a row at most. */
export function tidyParagraphs(text: string): string {
  return text
    .split(/\r\n|\r|\n/u)
    .map(tidyLine)
    .join('\n')
    .replace(/\n{3,}/gu, '\n\n')
    .trim();
}
