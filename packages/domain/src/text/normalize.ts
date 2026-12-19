/**
 * The marks that a letter keeps, such as an accent. No language needs so many: it is the limit of
 * the Stream-Safe Text Format of Unicode (UAX #15).
 */
const MAX_MARKS = 30;

const EXCESS_MARKS = new RegExp(`(\\p{M}{${String(MAX_MARKS)}})\\p{M}+`, 'gu');

/**
 * `normalize`, for a text that anyone can send. Unicode sorts the marks of each letter, and the time
 * it takes grows with the square of how many there are: one request full of marks would keep the
 * instance busy for minutes. Every text from outside goes through here instead.
 */
export function normalizeText(text: string, form: 'NFC' | 'NFD' | 'NFKD'): string {
  return text.replace(EXCESS_MARKS, '$1').normalize(form);
}
