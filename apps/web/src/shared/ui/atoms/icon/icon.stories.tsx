import type { Meta, StoryObj } from '@storybook/react-vite';

import { Icon, type IconName } from './icon';
import styles from './icon.stories.module.css';
import { LUCIDE_ICONS } from './lucide-icons';
import { OWN_ICONS } from './own-icons';

const OWN_NAMES = Object.keys(OWN_ICONS) as IconName[];
const LUCIDE_NAMES = Object.keys(LUCIDE_ICONS) as IconName[];

/** Every icon of a set, decorative, with the name that `Icon` takes. */
function Gallery({ names }: { names: IconName[] }) {
  return (
    <ul className={styles.gallery}>
      {names.map((name) => (
        <li key={name} className={styles.item}>
          <span className={styles.drawing}>
            <Icon name={name} />
          </span>
          <code className={styles.name}>{name}</code>
        </li>
      ))}
    </ul>
  );
}

const meta = {
  title: 'Atoms/Icon',
  component: Icon,
  args: { name: 'tiempo' },
  argTypes: {
    name: { control: 'select', options: [...OWN_NAMES, ...LUCIDE_NAMES] },
    labelId: { control: false },
  },
} satisfies Meta<typeof Icon>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Next to a text, which gives it its meaning: hidden from assistive technology. */
export const Decorative: Story = {};

/** Alone, with its accessible name from the catalog, as «Atrás» in the compact cooking mode. */
export const Labelled: Story = { args: { name: 'atras', labelId: 'cocinar.atras' } };

/** The 19 own icons of G1, at the stroke of its token `icon.stroke-width` and in the text color. */
export const OwnIcons: Story = { render: () => <Gallery names={OWN_NAMES} /> };

/** The Lucide icons that the web uses today. */
export const LucideIcons: Story = { render: () => <Gallery names={LUCIDE_NAMES} /> };
