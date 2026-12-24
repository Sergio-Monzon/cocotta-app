import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { TextField } from './text-field';
import styles from './text-field.stories.module.css';

// «Detalles (opcional)» of the report sheet (G2, 14b): its label, its hint, its help text and its
// limit of 500 characters, which the browser keeps, so it needs no error of its own (D-FIELDLIMIT).
const meta = {
  title: 'Molecules/TextField',
  component: TextField,
  args: {
    labelId: 'moderacion.reporte.detalles',
    placeholderId: 'moderacion.reporte.detalles.placeholder',
    helpId: 'moderacion.reporte.detalles.ayuda',
    helpValues: { max: 500 },
    maxLength: 500,
  },
  argTypes: {
    labelId: { control: false },
    placeholderId: { control: false },
    helpId: { control: false },
    helpValues: { control: false },
    errorId: { control: false },
  },
} satisfies Meta<typeof TextField>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * The fields of the accounts (G2 § 15) have no hint, and no limit of their own: they leave behind
 * what the details of 14b bring.
 */
const ACCOUNT = {
  placeholderId: undefined,
  helpId: undefined,
  helpValues: undefined,
  maxLength: undefined,
} as const;

/** «Contraseña», of c1, with a password of 15 characters or more already written (D-PASSWORD15). */
const PASSWORD = {
  ...ACCOUNT,
  kind: 'current-password',
  labelId: 'cuenta.campo.contrasena',
  defaultValue: 'caldo de pollo casero',
} as const;

/** Focuses the button inside a password field, and presses it, as a person with the keyboard does. */
function pressTheEye(canvasElement: HTMLElement): void {
  const button = canvasElement.querySelector('button');
  button?.focus();
  button?.click();
}

/** Empty, with its hint in `text.secondary` and its help text under it. */
export const Default: Story = {};

/** The label out of sight, where the screen already says what to write. It is still the name. */
export const HiddenLabel: Story = { args: { labelHidden: true } };

/** The focus ring of G1 § 3.5, which changes with the theme. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector('input')?.focus();
  },
};

/** Inactive but focusable, as G2 draws the field of Chef AI with no recipes left (15e). */
export const Inactive: Story = { args: { inactive: true } };

/**
 * An example of the error variant, not an error of this field: the border of G1's error and the
 * error under it, which describes the field. The message is borrowed from the onboarding, because
 * the details of 14b cannot be wrong, and the first form with validation brings its own messages to
 * G2's catalog.
 */
export const Error: Story = {
  name: 'Error variant (example message)',
  args: { errorId: 'onboarding.error' },
};

/**
 * «Correo electrónico», of c1: the address of the account, which the browser and a password manager
 * fill in as its username, with no capitals and no corrections (G2 § 15, WCAG 1.3.5).
 */
export const Email: Story = {
  args: { ...ACCOUNT, kind: 'email', labelId: 'cuenta.campo.correo' },
};

/**
 * «Contraseña», of c1, with what is written hidden, and the eye inside it at the end of its line:
 * the button «Mostrar la contraseña», not pressed (D-PASSWORDEYE).
 */
export const PasswordHidden: Story = { args: PASSWORD };

/**
 * The same password once the eye is pressed, with the keyboard: what is written shows, the eye is
 * crossed out, the button says that it is pressed, and the focus stays on it, with its ring.
 */
export const PasswordShown: Story = {
  args: PASSWORD,
  play: ({ canvasElement }) => {
    pressTheEye(canvasElement);
  },
};

/**
 * A new password, as in c4 and c9, with its help text: 15 characters at least (D-PASSWORD15) and
 * 4096 at most, the most that the policy takes, which the browser keeps with no message
 * (D-PASSWORDCAP).
 */
export const NewPassword: Story = {
  args: {
    ...ACCOUNT,
    kind: 'new-password',
    labelId: 'cuenta.campo.contrasena',
    helpId: 'cuenta.campo.contrasena.ayuda',
  },
};

/** A new password that is too short: the error of its rule, under its help text (c6 and c9). */
export const PasswordError: Story = {
  args: {
    ...ACCOUNT,
    kind: 'new-password',
    labelId: 'cuenta.campo.contrasena',
    helpId: 'cuenta.campo.contrasena.ayuda',
    errorId: 'cuenta.contrasena.error.corta',
    defaultValue: 'caldo',
  },
};

/**
 * An inactive password field, as every focusable inactive control: nobody can write in it, and the
 * eye still shows what is written, which changes nothing.
 */
export const PasswordInactive: Story = { args: { ...PASSWORD, inactive: true } };

/**
 * «Código de invitación», of c4, with a code already written: it is used once, so the browser is
 * asked to remember nothing, and it carries letters, so it takes the plain keyboard (T11.1).
 */
export const Code: Story = {
  args: {
    ...ACCOUNT,
    kind: 'code',
    labelId: 'alta.campo.codigo',
    helpId: 'alta.campo.codigo.ayuda',
    defaultValue: 'K7Q2-8XMA-9J3F-4B7N-2P7C-6WYZ',
  },
};

/**
 * «Alias», of c4 and c11, which is kept and shown in lowercase: it comes in capitals and shows in
 * lowercase, and takes 24 characters at most, which needs no message (D-ALIASLOWER, D-FIELDLIMIT).
 */
export const Alias: Story = {
  args: {
    ...ACCOUNT,
    kind: 'alias',
    labelId: 'cuenta.campo.alias',
    helpId: 'cuenta.campo.alias.ayuda',
    lowercase: true,
    defaultValue: 'Cocina.Ñandú',
  },
};

/** b2 of M4: the button that empties it, while it holds something. */
export const Search: Story = {
  args: { ...ACCOUNT, kind: 'search', labelId: 'buscar.campo' },
  render: function Searching(args) {
    const [text, setText] = useState('calabaza');
    return <TextField {...args} defaultValue={undefined} value={text} onChange={setText} />;
  },
};

/** On the three surfaces where G1 measures the border of a field: page, alternate and sheet. */
export const OnSurfaces: Story = {
  render: (args) => (
    <div className={styles.surfaces}>
      <div className={styles.default}>
        <TextField {...args} />
      </div>
      <div className={styles.alt}>
        <TextField {...args} />
      </div>
      <div className={styles.raised}>
        <TextField {...args} />
      </div>
    </div>
  ),
};
