// The styles of a component on the jsdom page, for what Testing Library cannot see on its own.
// Vitest does not process CSS, so a component renders with the class names of its module but with
// none of its rules. These helpers put the rules of a module, and the G1 tokens they read, on the
// page: jsdom resolves `var()` and inheritance, so a computed style says where a value came from.
// jsdom has no layout and no `:hover` or `:active`, so those states are read as rules instead.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The source of the web, where the modules of `shared/ui` live. */
const SOURCE = join(import.meta.dirname, '../../../src');

/** G1's component tokens, as `packages/tokens` keeps them. Its build makes each a CSS variable. */
const COMPONENT_TOKENS = join(
  import.meta.dirname,
  '../../../../../packages/tokens/tokens/component/components.json',
);

interface Token {
  $value: number | { value: number; unit: string };
}

/**
 * A component token of G1 as CSS writes it, by its dotted path: `icon.stroke-width` is `1.75`, and
 * `link.underline-offset` is `3px`. Its variable is `--cc-` and the path with dashes.
 */
export function componentToken(path: string): string {
  let node: unknown = JSON.parse(readFileSync(COMPONENT_TOKENS, 'utf8'));
  for (const key of path.split('.')) node = (node as Record<string, unknown> | undefined)?.[key];
  if (node === undefined) throw new Error(`No component token ${path}`);
  const { $value } = node as Token;
  return typeof $value === 'number' ? String($value) : `${String($value.value)}${$value.unit}`;
}

/** The CSS of a module of `src/shared/ui`, such as `atoms/icon/icon.module.css`. */
export function moduleCss(file: string): string {
  return readFileSync(join(SOURCE, 'shared/ui', file), 'utf8');
}

const added: HTMLStyleElement[] = [];

/**
 * Puts a module's rules on the page, under the class names that its import gives, and the tokens,
 * by their dotted path, as variables of the root, as `tokens.css` declares them. They stay until
 * `clearPageStyles`.
 */
export function stylePage(
  css: string,
  classes: CSSModuleClasses,
  tokens: Record<string, string> = {},
): void {
  const style = document.createElement('style');
  const root = Object.entries(tokens)
    .map(([path, value]) => `--cc-${path.replaceAll('.', '-')}: ${value};`)
    .join(' ');
  // Each class of the CSS is asked for its renamed class. One that the module does not export stops
  // here, before anything reaches the page: as `.undefined`, its rules would match nothing, and the
  // test would read an initial value far from the mistake.
  const renamed = css.replaceAll(/\.([a-z][\w-]*)/gi, (_selector, name: string) => {
    const className = classes[name];
    if (className === undefined) throw new Error(`The module has no class "${name}"`);
    return `.${className}`;
  });
  style.textContent = `:root { ${root} }\n${renamed}`;
  document.head.append(style);
  added.push(style);
}

/** Takes off the page what `stylePage` put there. */
export function clearPageStyles(): void {
  for (const style of added.splice(0)) style.remove();
}

/** The `media` of a rule inside `@starting-style`. */
export const STARTING_STYLE = '@starting-style';

interface Rule {
  /**
   * What the rule depends on, if anything: the condition of the media query around it, such as
   * `(hover: hover)`, or `@starting-style` for the style that an element starts from when it opens.
   */
  media: string | undefined;
  /** As jsdom writes it, with double quotes. */
  selector: string;
  style: CSSStyleDeclaration;
}

/** The rules of a stylesheet, as jsdom parses it, each with the media query or the at-rule around it. */
export function rulesOf(css: string): Rule[] {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  const rules: Rule[] = [];
  const collect = (list: CSSRuleList, media?: string) => {
    for (const rule of Array.from(list)) {
      if (rule instanceof CSSMediaRule) collect(rule.cssRules, rule.conditionText);
      else if (rule instanceof CSSStartingStyleRule) collect(rule.cssRules, STARTING_STYLE);
      else if (rule instanceof CSSStyleRule) {
        rules.push({ media, selector: rule.selectorText, style: rule.style });
      }
    }
  };
  if (style.sheet !== null) collect(style.sheet.cssRules);
  style.remove();
  return rules;
}
