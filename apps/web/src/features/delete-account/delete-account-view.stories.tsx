import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { DeleteAccountView } from './delete-account-view';

// c13, the first step of deleting the account (G2 § 15), in each of its states: with the effects,
// while the account is read, and when it cannot be. `pnpm test:stories` passes axe over each one in
// the four themes. Full screen, as a page, inside `ScreenFocus`, as `app.tsx` puts every screen.
const meta = {
  title: 'Features/DeleteAccount/Effects',
  component: DeleteAccountView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    alias: 'maria',
    onBack: () => undefined,
    onContinue: () => undefined,
  },
  argTypes: {
    onBack: { control: false },
    onContinue: { control: false },
  },
} satisfies Meta<typeof DeleteAccountView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** c13: the title, the lead, the five effects, «Aviso: no se puede deshacer.», «Volver» and «Continuar». */
export const Loaded: Story = {};

/** Until the account arrives only the title and «Volver» show, so that there is always a way out. */
export const Loading: Story = { args: { alias: undefined } };

/** The account could not be read: no connection, in place of the effects. */
export const Offline: Story = { args: { alias: undefined, failureId: 'comun.sin_conexion' } };

/** The account could not be read: something failed on our side. */
export const ServerError: Story = {
  args: { alias: undefined, failureId: 'comun.error_servidor' },
};
