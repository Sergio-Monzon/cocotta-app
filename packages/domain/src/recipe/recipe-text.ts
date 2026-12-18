/** The length of a text as a person counts it, more or less: an emoji is one and not two. */
export function lengthOf(text: string): number {
  return Array.from(text).length;
}

/** A text of one line: accents in one form, no control characters and single spaces. */
export function tidyLine(text: string): string {
  return (
    text
      .normalize('NFC')
      // Every control character that is not a space, such as NUL, which Postgres refuses.
      .replace(/[^\P{Cc}\s]+/gu, '')
      .replace(/\s+/gu, ' ')
      .trim()
  );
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
