import type { Meta, StoryObj } from '@storybook/react-vite';

import surfaces from '../link/link.stories.module.css';
import { LinkButton } from './link-button';

const meta = {
  title: 'Atoms/LinkButton',
  component: LinkButton,
  args: {
    labelId: 'ingrediente.alergenos.indicar',
    nameId: 'ingrediente.alergenos.indicar.a11y',
    values: { modo: 'indicar', ingrediente: 'preparado de la abuela' },
    onClick: () => undefined,
  },
  argTypes: {
    labelId: { control: false },
    nameId: { control: false },
    values: { control: false },
    onClick: { control: false },
  },
} satisfies Meta<typeof LinkButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The focus ring of G1 § 3.5, which changes with the theme. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector('button')?.focus();
  },
};

/** On the three surfaces where G1 measures the color of links: page, alternate and sheet. */
export const OnSurfaces: Story = {
  render: (args) => (
    <div className={surfaces.surfaces}>
      <div className={surfaces.default}>
        <LinkButton {...args} />
      </div>
      <div className={surfaces.alt}>
        <LinkButton {...args} />
      </div>
      <div className={surfaces.raised}>
        <LinkButton {...args} />
      </div>
    </div>
  ),
};
