import type { Meta, StoryObj } from '@storybook/react-vite';

import { IconButton } from './icon-button';
import styles from './icon-button.stories.module.css';

const meta = {
  title: 'Atoms/IconButton',
  component: IconButton,
  args: { name: 'x', labelId: 'comun.cerrar', onClick: () => undefined },
  argTypes: { labelId: { control: false }, onClick: { control: false } },
} satisfies Meta<typeof IconButton>;

export default meta;

type Story = StoryObj<typeof meta>;

/** On the page, `surface.default`, as in the header of a screen (G2 § 0.2). */
export const OnThePage: Story = {};

/** On a sheet, `surface.raised`, as «Cerrar» in its header (14b). */
export const OnASheet: Story = {
  render: (args) => (
    <div className={styles.sheet}>
      <IconButton {...args} />
    </div>
  ),
};

/** «Accesibilidad», at the top right of the page, which opens the settings sheet (D-ACCENTRY). */
export const Accessibility: Story = {
  args: { name: 'accessibility', labelId: 'accesibilidad.abrir' },
};

/** The focus ring of G1 § 3.5. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector('button')?.focus();
  },
};
