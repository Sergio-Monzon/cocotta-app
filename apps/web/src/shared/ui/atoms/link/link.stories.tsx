import type { Meta, StoryObj } from '@storybook/react-vite';

import { Link } from './link';
import styles from './link.stories.module.css';

const meta = {
  title: 'Atoms/Link',
  component: Link,
  args: { href: '#', labelId: 'onboarding.saltar' },
  argTypes: { labelId: { control: false }, values: { control: false } },
} satisfies Meta<typeof Link>;

export default meta;

type Story = StoryObj<typeof meta>;

/** «Saltar», the 44 px link at the top of the onboarding greeting (G2 § 4). */
export const Default: Story = {};

/** The link to comment in the short celebration, with a value of its message (G2 § 9, PO-18). */
export const WithValues: Story = {
  args: { labelId: 'celebrar.comentar.enlace', values: { autoria: 'propia' } },
};

/**
 * «Cómo cancelar con Apple», which leaves the app: the external-link icon after its text, and a
 * name that says so (G2 § 2). The URL is G2's, still to be checked by the Developer Manager.
 */
export const External: Story = {
  args: {
    href: 'https://support.apple.com/es-es/118428',
    labelId: 'pago.cancelar.ayuda_apple',
    external: true,
  },
};

/** The focus ring of G1 § 3.5, which changes with the theme. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector('a')?.focus();
  },
};

/** On the three surfaces where G1 measures the color of links: page, alternate and sheet. */
export const OnSurfaces: Story = {
  render: (args) => (
    <div className={styles.surfaces}>
      <div className={styles.default}>
        <Link {...args} />
      </div>
      <div className={styles.alt}>
        <Link {...args} />
      </div>
      <div className={styles.raised}>
        <Link {...args} />
      </div>
    </div>
  ),
};
