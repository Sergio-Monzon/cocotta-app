import type { Meta, StoryObj } from '@storybook/react-vite';

import { Checkbox } from '../../atoms/checkbox/checkbox';
import { CheckboxGroup } from './checkbox-group';

// The groups of the sheet of filters (b3 of M4).
const meta = {
  title: 'Molecules/CheckboxGroup',
  component: CheckboxGroup,
  args: {
    legendId: 'buscar.filtros.alergenos',
    helpId: 'buscar.filtros.alergenos.ayuda',
    children: (
      <>
        <Checkbox labelId="alergeno.gluten" checked onChange={() => undefined} />
        <Checkbox labelId="alergeno.crustaceos" />
        <Checkbox
          labelId="alergeno.frutos_de_cascara"
          helpId="buscar.filtros.alergenos.frutos_de_cascara"
        />
      </>
    ),
  },
  argTypes: {
    legendId: { control: false },
    helpId: { control: false },
    children: { control: false },
  },
} satisfies Meta<typeof CheckboxGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
