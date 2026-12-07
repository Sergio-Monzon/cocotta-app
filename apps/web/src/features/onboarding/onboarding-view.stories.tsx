import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { OnboardingView } from './onboarding-view';

// 17a, «¿Cómo sueles cocinar?» (G2 § 4), in each of its states: unanswered, with its error, with an
// option chosen (17b), while it saves, and the two failures of saving. s2 is the same screen at
// 320 pt and 200 %, which `e2e/tests/onboarding.spec.ts` reaches in the browser. `pnpm test:stories`
// passes axe over each one in the four themes. Full screen, as a page, inside `ScreenFocus`, as
// `app.tsx` puts every screen.
const meta = {
  title: 'Features/Onboarding',
  component: OnboardingView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    saving: false,
    onChoose: () => undefined,
    onContinue: () => undefined,
  },
  argTypes: {
    onChoose: { control: false },
    onContinue: { control: false },
  },
} satisfies Meta<typeof OnboardingView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** 17a: the question, nothing chosen nor recommended, and «Continuar» inactive but focusable. */
export const Unanswered: Story = {};

/** 17a after «Continuar»: the error in the footer, above the button, which it describes. */
export const UnansweredError: Story = { args: { messageId: 'onboarding.error' } };

/** 17b: «A diario o de forma profesional» chosen, and «Continuar» active. */
export const Chosen: Story = { args: { answer: 'diario' } };

/** While «Continuar» saves the answer: the options and the button inactive. */
export const Saving: Story = { args: { answer: 'diario', saving: true } };

/** The answer could not be saved without connection, and stays chosen. */
export const Offline: Story = { args: { answer: 'diario', messageId: 'comun.sin_conexion' } };

/** The answer could not be saved because of a failure on our side. */
export const ServerError: Story = {
  args: { answer: 'diario', messageId: 'comun.error_servidor' },
};
