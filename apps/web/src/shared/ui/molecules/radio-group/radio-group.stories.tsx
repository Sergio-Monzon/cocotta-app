import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import type { MessageId } from '../../../i18n/message-ids';
import { RadioGroup, type RadioOption } from './radio-group';
import styles from './radio-group.stories.module.css';

/** The contrast of ACC-1 (G2 § 14), with «Sistema» first. */
const CONTRAST: readonly RadioOption<string>[] = [
  { value: 'system', labelId: 'accesibilidad.contraste.opcion', labelValues: { o: 'sistema' } },
  { value: 'normal', labelId: 'accesibilidad.contraste.opcion', labelValues: { o: 'normal' } },
  { value: 'more', labelId: 'accesibilidad.contraste.opcion', labelValues: { o: 'mas' } },
];

/** The steps of the text size of ACC-1 (D-ACCSIZE), written as percentages. */
const SIZES: readonly RadioOption<string>[] = ['1', '1.25', '1.5', '1.75', '2'].map((escala) => ({
  value: escala,
  labelId: 'accesibilidad.tamano.opcion',
  labelValues: { escala: Number(escala) },
}));

interface GroupProps {
  legendId: MessageId;
  helpId?: MessageId | undefined;
  errorId?: MessageId;
  options: readonly RadioOption<string>[];
  value: string | undefined;
  columns?: boolean;
}

/**
 * As a sheet holds it, on `surface.raised`, where G2 draws its radios (14b and § 14), choosing as
 * the person presses or moves with the arrows.
 */
function OnTheSheet({ value: initial, ...props }: GroupProps) {
  const [value, setValue] = useState(initial);
  return (
    <div className={styles.sheet}>
      <RadioGroup {...props} value={value} onChange={setValue} />
    </div>
  );
}

const meta = {
  title: 'Molecules/RadioGroup',
  component: OnTheSheet,
  args: {
    legendId: 'accesibilidad.contraste',
    helpId: 'accesibilidad.contraste.ayuda',
    options: CONTRAST,
    value: 'system',
  },
  argTypes: { options: { control: false } },
} satisfies Meta<typeof OnTheSheet>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The contrast of the settings sheet (G2 § 14), on «Sistema», with its help line. */
export const Default: Story = {};

/** «Más contraste» chosen: a ring in the brand and a dot, so it does not depend on color. */
export const Chosen: Story = { args: { value: 'more' } };

/** A group with no help line, as the theme of G2 § 14. */
export const WithoutHelp: Story = {
  args: {
    legendId: 'accesibilidad.tema',
    helpId: undefined,
    options: [
      { value: 'system', labelId: 'accesibilidad.tema.opcion', labelValues: { o: 'sistema' } },
      { value: 'light', labelId: 'accesibilidad.tema.opcion', labelValues: { o: 'claro' } },
      { value: 'dark', labelId: 'accesibilidad.tema.opcion', labelValues: { o: 'oscuro' } },
    ],
  },
};

/** The five steps of the text size, as percentages from `Intl` (D-ACCSIZE). */
export const Percentages: Story = {
  args: {
    legendId: 'accesibilidad.tamano',
    helpId: 'accesibilidad.tamano.ayuda',
    options: SIZES,
    value: '1',
  },
};

/** The focus ring of G1 § 3.5 round the row of the chosen radio, where the Tab key stops. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector<HTMLInputElement>('input:checked')?.focus();
  },
};

/** What the page needs and the person has not chosen, under the options. */
export const WithError: Story = {
  args: { value: undefined, helpId: undefined, errorId: 'receta.publicar.error.dificultad' },
};

/** Short options, in columns while they fit, as the times of a search (b3 of M4). */
export const InColumns: Story = {
  args: {
    legendId: 'buscar.filtros.tiempo',
    helpId: undefined,
    options: [
      { value: 'any', labelId: 'buscar.filtros.tiempo.cualquiera' },
      ...[15, 30, 60].map((n) => ({
        value: String(n),
        labelId: 'buscar.filtro.tiempo' as const,
        labelValues: { n },
      })),
    ],
    value: '30',
    columns: true,
  },
};
