/** The two files of a photo, by the random name that the recipe keeps (ADR-0016). */
export function photoFiles(photoKey: string): { large: string; small: string } {
  return { large: `${photoKey}/large.webp`, small: `${photoKey}/small.webp` };
}
