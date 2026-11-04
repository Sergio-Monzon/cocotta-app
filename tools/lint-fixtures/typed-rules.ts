// Linted by `lint:control` as if it were domain code. Two of these rules need type information.
type Level = 'easy' | 'hard';

export const anything: any = 1; // lint-control: @typescript-eslint/no-explicit-any

export function start(work: Promise<void>): void {
  work; // lint-control: @typescript-eslint/no-floating-promises
}

export function label(level: Level): string {
  // prettier-ignore
  switch (level) { // lint-control: @typescript-eslint/switch-exhaustiveness-check
    case 'easy':
      return 'easy';
  }
  return '';
}
