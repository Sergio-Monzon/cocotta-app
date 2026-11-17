# Skeletons

The shapes of the three first components, cut to what every new one repeats. Replace `Thing`, `thing` and the ids. Every id must be in `es-ES.json` first, or it does not compile.

## Test: `apps/web/test/shared/ui/atoms/thing/thing.test.tsx`

Write it first. Test what a person perceives: role, accessible name, focus, what pressing does.

```tsx
import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import { CodedError } from '../../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { Thing, type ThingVariant } from '../../../../../src/shared/ui/atoms/thing/thing';

function renderThing(thing: ReactElement) {
  return render(<AppIntlProvider>{thing}</AppIntlProvider>);
}

describe('Thing', () => {
  it('says what it is with a text from the catalog', () => {
    renderThing(<Thing labelId="comun.cancelar" />);

    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDefined();
  });

  it('fails with a coded error for a variant that it does not know', () => {
    const unknown = 'no-such-variant' as ThingVariant;

    expect(() => renderThing(<Thing labelId="comun.cancelar" variant={unknown} />)).toThrow(
      CODES.THING_VARIANT_UNKNOWN,
    );
    expect(() => renderThing(<Thing labelId="comun.cancelar" variant={unknown} />)).toThrow(
      CodedError,
    );
  });
});
```

For RED, export an empty `Thing` that returns `null`.

## Component: `apps/web/src/shared/ui/atoms/thing/thing.tsx`

```tsx
import { useIntl } from 'react-intl';

import { CodedError } from '../../../errors/coded-error';
import { CODES } from '../../../errors/codes';
import type { MessageId } from '../../../i18n/message-ids';
import styles from './thing.module.css';

const VARIANTS = { plain: styles.plain, quiet: styles.quiet } as const;

export type ThingVariant = keyof typeof VARIANTS;

interface ThingProps {
  /** The id in the catalog of what it says. */
  labelId: MessageId;
  /** The values of its ICU message. */
  values?: Record<string, string | number>;
  variant?: ThingVariant;
}

/** One sentence on what it is, and the G2 or G1 section that defines it. */
export function Thing({ labelId, values, variant = 'plain' }: ThingProps) {
  const intl = useIntl();
  if (!Object.hasOwn(VARIANTS, variant)) throw new CodedError(CODES.THING_VARIANT_UNKNOWN);
  return (
    <button type="button" className={[styles.thing, VARIANTS[variant]].join(' ')}>
      {intl.formatMessage({ id: labelId }, values)}
    </button>
  );
}
```

## Styles: `thing.module.css`

Only `var(--cc-…)` for color, font, duration and curve; Stylelint refuses anything else. Open with a comment that names the G1 or G2 section of the values. Copy the focus ring from `button.module.css`.

## Stories: `apps/web/src/shared/ui/atoms/thing/thing.stories.tsx`

```tsx
import type { Meta, StoryObj } from '@storybook/react-vite';

import { Thing } from './thing';

const meta = {
  title: 'Atoms/Thing',
  component: Thing,
  args: { labelId: 'comun.cancelar' },
  argTypes: { labelId: { control: false }, values: { control: false } },
} satisfies Meta<typeof Thing>;

export default meta;

type Story = StoryObj<typeof meta>;

/** One line on where G2 uses it. */
export const Plain: Story = {};

export const Quiet: Story = { args: { variant: 'quiet' } };

export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector('button')?.focus();
  },
};
```

Layout for a story that shows several, if needed, goes in `thing.stories.module.css`, also with tokens.
