// Linted by `lint:control` as if it were a web component: the typed rules must also reach `.tsx`.
export function Component({ work }: { work: Promise<void> }) {
  work; // lint-control: @typescript-eslint/no-floating-promises
  const anything: any = 1; // lint-control: @typescript-eslint/no-explicit-any
  return <p>{anything}</p>;
}
