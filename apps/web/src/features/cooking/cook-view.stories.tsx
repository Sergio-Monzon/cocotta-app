import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { CookDoneView } from './cook-done-view';
import { CookEndView } from './cook-end-view';
import { CookStepView } from './cook-step-view';
import { MarkErrorWindow } from './mark-error-window';

// «Cocinar ahora» (S3 and S8 of M5): a step alone on the screen, and the end. `pnpm test:stories` passes axe
// over each one in the four themes.

const STEPS = [
  'Precalienta el horno a 200 °C y forra el molde con papel de hornear.',
  'Bate el queso con el azúcar hasta que no queden grumos.',
  'Añade los huevos de uno en uno y después la nata.',
  'Vierte la mezcla en el molde.',
  'Hornea 40 minutos, hasta que esté dorada.',
  'Deja templar la tarta y desmóldala.',
];

const meta = {
  title: 'Features/Cooking',
  component: CookStepView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    title: 'Tarta de queso tostada',
    steps: STEPS,
    step: 2,
    onStep: () => undefined,
    onEnd: () => undefined,
    onLeave: () => undefined,
    onAccessibility: () => undefined,
  },
} satisfies Meta<typeof CookStepView>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Step: Story = {};

/** Without «Atrás», whose place stays. */
export const FirstStep: Story = { args: { step: 0 } };

/** u1 */
export const LastStep: Story = { args: { step: 5 } };

/** The most steps that a recipe has, and one longer than the window, under a foot that stays. */
export const LongRecipe: Story = {
  args: {
    steps: Array.from({ length: 40 }, () => STEPS.join('\n\n')),
    step: 20,
  },
};

/** The compact mode of G2 § 12. */
export const LargeText: Story = {
  beforeEach: () => {
    document.documentElement.dataset.textScale = 'compact';
    return () => {
      delete document.documentElement.dataset.textScale;
    };
  },
};

const end = (props: Partial<ComponentProps<typeof CookEndView>>): Story => ({
  render: ({ title }) => (
    <CookEndView
      title={title}
      mark="unmarked"
      onMark={() => undefined}
      onBack={() => undefined}
      onLeave={() => undefined}
      {...props}
    />
  ),
});

/** u2 */
export const End: Story = end({});

/** u5 */
export const EndUndone: Story = end({ mark: 'withdrawn' });

/** u6 */
export const EndOffline: Story = end({ errorId: 'receta.marca.sin_conexion' });

/** u8 */
export const EndMarkedToday: Story = end({ mark: 'marked' });

/** u9 */
export const EndSignedOut: Story = end({ mark: 'unknown', signInHref: '#' });

// Any drawing of the app, for a story that asks for nothing.
const PHOTO = new URL('../../shared/ui/atoms/recipe-photo/drawings/plate-oval.svg', import.meta.url)
  .href;

const done = (props: Partial<ComponentProps<typeof CookDoneView>> = {}): Story => ({
  render: ({ title }) => (
    <CookDoneView
      title={title}
      photo={PHOTO}
      onPhotoBroken={() => undefined}
      onWithdraw={() => undefined}
      onLeave={() => undefined}
      {...props}
    />
  ),
});

/** u3 */
export const Celebrated: Story = done();

/** u11 */
export const NotWithdrawn: Story = done({ errorId: 'receta.marca.sin_conexion' });

/** u12 */
export const CelebratedWithoutPhoto: Story = {
  ...done({ photo: null }),
  args: { title: 'Alcachofas gratinadas con crema de calabaza asada y romero' },
};

/** The same errors with the phone lying down and large text. */
export const ErrorWindow: Story = {
  render: () => (
    <MarkErrorWindow
      errorId="receta.marca.sin_conexion"
      times={1}
      sending={false}
      onRetry={() => undefined}
      onClose={() => undefined}
    />
  ),
};
