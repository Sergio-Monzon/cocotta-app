import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { ChangeAliasView } from './change-alias-view';

// c11, «Cambiar el alias» (G2 § 15), in each of its states: at rest, the errors of the field, the
// errors of the form, while it saves, and while the account is read or cannot be. `pnpm test:stories`
// passes axe over each one in the four themes. Full screen, as a page, inside `ScreenFocus`, as
// `app.tsx` puts every screen.
const meta = {
  title: 'Features/ChangeAlias',
  component: ChangeAliasView,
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
    sending: false,
    onSubmit: () => undefined,
    onCancel: () => undefined,
  },
  argTypes: {
    onSubmit: { control: false },
    onCancel: { control: false },
  },
} satisfies Meta<typeof ChangeAliasView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** c11: the title, the «Aviso:», the field with its help, «Guardar el alias» and «Cancelar». */
export const AtRest: Story = {};

/** An alias with a rule that it breaks, in its field. */
export const TooShort: Story = { args: { fieldError: { id: 'alias.error.corto' } } };

/** An alias that is someone's, retired, or too like another one: the key is taken. */
export const NotAvailable: Story = { args: { fieldError: { id: 'alias.error.no_disponible' } } };

/** The 30 days have not passed, for instance after a change from another device. */
export const TooSoon: Story = {
  args: { failure: { id: 'alias.cambiar.espera', firstAllowedOn: '2027-01-03' } },
};

/** The account of the README, whose alias never changes: the API refuses when it is saved. */
export const Protected: Story = { args: { failure: { id: 'alias.cambiar.protegido' } } };

/** Without connection. */
export const Offline: Story = { args: { failure: { id: 'comun.sin_conexion' } } };

/** Something failed on our side. */
export const ServerError: Story = { args: { failure: { id: 'comun.error_servidor' } } };

/** «Guardar el alias» inactive but focusable. G2 gives c11 no «Info:» while it saves. */
export const Saving: Story = { args: { sending: true } };

/** Until the account arrives only the title and «Cancelar» show, so that there is always a way out. */
export const Loading: Story = { args: { alias: undefined } };

/** The account could not be read: the failure above «Cancelar». */
export const AccountUnreadable: Story = {
  args: { alias: undefined, failure: { id: 'comun.sin_conexion' } },
};
