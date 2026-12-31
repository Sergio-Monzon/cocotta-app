import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { CookEndView } from './cook-end-view';
import { CookStepView } from './cook-step-view';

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

/** u2, before marking the recipe as cooked. */
export const End: Story = {
  render: ({ title }) => (
    <CookEndView title={title} onBack={() => undefined} onLeave={() => undefined} />
  ),
};
