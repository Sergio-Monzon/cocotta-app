import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useState, type ComponentProps } from 'react';
import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import { Button } from '../../atoms/button/button';
import { Dialog } from './dialog';
import styles from './dialog.stories.module.css';

/** The sample alias of G2's board (PR-10). */
const ALIAS = '@pepe_fogones';

/**
 * Ends the motion of what has just opened, so that a story shows the dialog as it stays open and
 * axe reads its final colors, not a frame of its fade. Opening it again with its button shows the
 * motion.
 */
function useSettledMotion() {
  useEffect(() => {
    for (const animation of document.getAnimations()) animation.finish();
  }, []);
}

/** What a story sets: the dialog, and the button of the page that opens it, if it shows one. */
type PageArgs = Omit<ComponentProps<typeof Dialog>, 'open' | 'onCancel' | 'onConfirm'> & {
  openerId?: MessageId;
  openerValues?: Record<string, string | number>;
};

/** As a page holds it: open when the story starts, closed by either option, opened by its button. */
function AsOnAPage({ openerId, openerValues, ...dialog }: PageArgs) {
  const [open, setOpen] = useState(true);
  useSettledMotion();
  return (
    <>
      {openerId !== undefined && (
        <Button
          variant="neutral"
          labelId={openerId}
          values={openerValues}
          onClick={() => {
            setOpen(true);
          }}
        />
      )}
      <Dialog
        {...dialog}
        open={open}
        onCancel={() => {
          setOpen(false);
        }}
        onConfirm={() => {
          setOpen(false);
        }}
      />
    </>
  );
}

/** The consequences of blocking, one point each, and the note under them (14c). */
function BlockingBody() {
  const intl = useIntl();
  const points = intl.formatMessage({ id: 'moderacion.bloquear.dialogo.puntos' }).split('|');
  return (
    <>
      <ul className={styles.points}>
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      <p className={styles.note}>
        {intl.formatMessage({ id: 'moderacion.bloquear.dialogo.nota' })}
      </p>
    </>
  );
}

/** What the plan costs and how it is made (16f), with sample numbers. */
function PlanBody() {
  const intl = useIntl();
  return (
    <>
      <p className={styles.lead}>
        {intl.formatMessage({ id: 'chef.plan.consumo' }, { recetas: 21, quedaran: 18 })}
      </p>
      <p className={styles.help}>{intl.formatMessage({ id: 'chef.plan.tandas' })}</p>
    </>
  );
}

/** The sample date of 15d on G2's board, the 12 of November. */
const ENDS = new Date(2026, 10, 12);

/**
 * The points of cancelling Premium bought in App Store (15d), with the board's samples: 42 recipes
 * of Chef AI left and 3 cookbooks. A point that the catalog leaves empty is not drawn.
 */
function PremiumBody() {
  const intl = useIntl();
  const points = intl
    .formatMessage(
      { id: 'pago.cancelar.puntos' },
      {
        tienda: 'app_store',
        fecha: ENDS,
        sin_usar: intl.formatMessage({ id: 'pago.cancelar.sin_usar' }, { quedan: 42, fecha: ENDS }),
        libros: intl.formatMessage(
          { id: 'pago.cancelar.libros' },
          { libros_activos: 'si', n_libros: 3 },
        ),
      },
    )
    .split('|')
    .filter((point) => point !== '');
  return (
    <ul className={styles.points}>
      {points.map((point) => (
        <li key={point}>{point}</li>
      ))}
    </ul>
  );
}

// The confirmation dialog of G2 § 0.2, as 14c draws it: «¿Bloquear a…?», with «Cancelar» first.
const meta = {
  title: 'Molecules/Dialog',
  component: AsOnAPage,
  args: {
    openerId: 'moderacion.bloquear',
    openerValues: { alias: ALIAS },
    titleId: 'moderacion.bloquear.dialogo.titulo',
    titleValues: { alias: ALIAS },
    children: <BlockingBody />,
    cancelId: 'comun.cancelar',
    confirmId: 'moderacion.bloquear.confirmar',
    confirmVariant: 'serious',
  },
  argTypes: {
    openerId: { control: false },
    openerValues: { control: false },
    titleId: { control: false },
    titleValues: { control: false },
    children: { control: false },
    cancelId: { control: false },
    confirmId: { control: false },
    confirmValues: { control: false },
  },
} satisfies Meta<typeof AsOnAPage>;

export default meta;

type Story = StoryObj<typeof meta>;

/** 14c: the serious «Bloquear», and the focus on «Cancelar», the option that changes nothing. */
export const Serious: Story = {};

/** 16f: «Generar plan» moves forward, so it is the primary button. */
export const Primary: Story = {
  args: {
    openerId: undefined,
    titleId: 'chef.plan.titulo',
    titleValues: {},
    children: <PlanBody />,
    confirmId: 'chef.plan.generar',
    confirmVariant: 'primary',
  },
};

/**
 * 15d: «¿Cancelar Premium?», with its two options stacked at full width, «Mantener Premium» on top
 * (D-DIALOGSTACK).
 */
export const Stacked: Story = {
  args: {
    openerId: 'pago.cancelar.entrada',
    openerValues: {},
    titleId: 'pago.cancelar.titulo',
    titleValues: {},
    children: <PremiumBody />,
    cancelId: 'pago.cancelar.mantener',
    confirmId: 'pago.cancelar',
    confirmValues: { tienda: 'app_store' },
    confirmVariant: 'serious',
    stacked: true,
  },
};

/**
 * The compact mode of G2 § 12 (`e` ≥ 1.5), which the script before the first paint marks on the
 * root: the dialog takes the height there is and scrolls, the focus starts on its title, and its
 * options are stacked (D-DIALOGSTACK).
 */
export const Compact: Story = {
  beforeEach: () => {
    document.documentElement.dataset.textScale = 'compact';
    return () => {
      delete document.documentElement.dataset.textScale;
    };
  },
};
