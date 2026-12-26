import type { Meta, StoryObj } from '@storybook/react-vite';

import { ScreenFocus } from '../../shared/ui/screen/screen-focus';
import { SettingsView, type SettingsAccount } from './settings-view';

// c10, Perfil › Ajustes, and c12, with another zone on the device (G2 § 15), in each of its states.
// `pnpm test:stories` passes axe over each one in the four themes. Full screen, as a page, inside
// `ScreenFocus`, as `app.tsx` puts every screen.

/** An account with an answer, that can change its alias, and the same zone as its device. */
const ACCOUNT: SettingsAccount = {
  alias: 'maria',
  avatar: { kind: 'initial' },
  aliasChange: { allowed: true, firstAllowedOn: '2026-12-01' },
  answer: 'diario',
  answerSaving: false,
  zone: { id: 'Europe/Madrid', name: 'hora de Europa central' },
  zoneSaving: false,
};

const CANARY = { id: 'Atlantic/Canary', name: 'hora de Europa occidental' };

const meta = {
  title: 'Features/Settings',
  component: SettingsView,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <ScreenFocus>
        <Story />
      </ScreenFocus>
    ),
  ],
  args: {
    leaving: false,
    failed: false,
    account: ACCOUNT,
    onSignOut: () => undefined,
    onChooseAnswer: () => undefined,
    onUseDeviceZone: () => undefined,
    onOpenAccessibility: () => undefined,
  },
  argTypes: {
    onSignOut: { control: false },
    onChooseAnswer: { control: false },
    onUseDeviceZone: { control: false },
    onOpenAccessibility: { control: false },
  },
} satisfies Meta<typeof SettingsView>;

export default meta;

type Story = StoryObj<typeof meta>;

/** c10: «Alias», «¿Cómo sueles cocinar?», «Zona horaria», «Accesibilidad» and «Cuenta». */
export const AtRest: Story = {};

/** a3 of M4: the image has just been changed. */
export const ImageChanged: Story = {
  args: {
    account: { ...ACCOUNT, avatar: { kind: 'drawing', drawing: 'tomato' }, avatarDone: true },
    hasProfile: true,
  },
};

/** u3 of M4: with something published. */
export const WithProfile: Story = { args: { hasProfile: true } };

/** u4: with nothing published. */
export const WithoutProfile: Story = { args: { hasProfile: false } };

/** Until the account arrives only the title and «Cuenta» show, so that there is always a way out. */
export const Loading: Story = { args: { account: undefined } };

/** The account could not be read: no connection, in place of the sections. */
export const AccountOffline: Story = {
  args: { account: undefined, loadFailureId: 'comun.sin_conexion' },
};

/** The account could not be read: the error of our side. */
export const AccountFailed: Story = {
  args: { account: undefined, loadFailureId: 'comun.error_servidor' },
};

/** The alias cannot change yet: the day from which it can, in place of «Cambiar el alias». */
export const AliasChangeLater: Story = {
  args: {
    account: { ...ACCOUNT, aliasChange: { allowed: false, firstAllowedOn: '2027-01-03' } },
  },
};

/** An account that has not answered the question of onboarding yet: no option is chosen. */
export const NoAnswer: Story = { args: { account: { ...ACCOUNT, answer: undefined } } };

/** The choice is being saved: the options are inactive, and the chosen one shows. */
export const AnswerSaving: Story = {
  args: { account: { ...ACCOUNT, answer: 'gusto', answerSaving: true } },
};

/** The choice was saved: «Hecho:» under the options. */
export const AnswerSaved: Story = {
  args: { account: { ...ACCOUNT, answer: 'gusto', answerStatus: 'done' } },
};

/** The choice could not be saved, with no connection: the saved option is chosen again. */
export const AnswerOffline: Story = {
  args: { account: { ...ACCOUNT, answerStatus: 'comun.sin_conexion' } },
};

/** The choice could not be saved, on our side. */
export const AnswerFailed: Story = {
  args: { account: { ...ACCOUNT, answerStatus: 'comun.error_servidor' } },
};

/** c12: the device has another zone, and «Usar la de este dispositivo» offers it. */
export const OtherZoneOnDevice: Story = {
  args: { account: { ...ACCOUNT, deviceZone: CANARY } },
};

/** The zone of the device is being sent: the button is inactive. */
export const ZoneSaving: Story = {
  args: { account: { ...ACCOUNT, deviceZone: CANARY, zoneSaving: true } },
};

/** c12 after the change: it waits for its day, and there is nothing left to offer. */
export const ZoneChangePending: Story = {
  args: {
    account: { ...ACCOUNT, pendingZone: { zone: CANARY, startsOn: '2026-12-08' } },
  },
};

/** A change waits for another zone than the one of the device: the button and the change. */
export const ZoneChangePendingAndOffered: Story = {
  args: {
    account: {
      ...ACCOUNT,
      pendingZone: { zone: CANARY, startsOn: '2026-12-08' },
      deviceZone: ACCOUNT.zone,
    },
  },
};

/** The zone could not be sent, with no connection: the button stays. */
export const ZoneOffline: Story = {
  args: {
    account: { ...ACCOUNT, deviceZone: CANARY, zoneFailureId: 'comun.sin_conexion' },
  },
};

/** The zone could not be sent, on our side. */
export const ZoneFailed: Story = {
  args: {
    account: { ...ACCOUNT, deviceZone: CANARY, zoneFailureId: 'comun.error_servidor' },
  },
};

/** While it signs out: «Cerrar sesión» inactive, and still focusable. */
export const Leaving: Story = { args: { leaving: true } };

/** It could not sign out: the error of our side, above the button. */
export const SignOutFailed: Story = { args: { failed: true } };

/** c10 after c11 saved the alias: «Hecho: ahora tu alias es …» under it (G2 § 15). */
export const AliasChanged: Story = {
  args: {
    account: {
      ...ACCOUNT,
      alias: 'marta',
      aliasChange: { allowed: false, firstAllowedOn: '2027-01-03' },
      aliasDone: 'marta',
    },
  },
};
