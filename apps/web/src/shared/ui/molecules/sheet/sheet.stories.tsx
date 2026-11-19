import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useState } from 'react';
import { useIntl } from 'react-intl';

import { Button } from '../../atoms/button/button';
import { TextField } from '../text-field/text-field';
import { Sheet } from './sheet';
import styles from './sheet.stories.module.css';

/**
 * Ends the motion of what has just opened, so that a story shows the sheet as it stays open and axe
 * reads its final colors, not a frame of its way up. Opening it again with its button shows the
 * motion.
 */
function useSettledMotion() {
  useEffect(() => {
    for (const animation of document.getAnimations()) animation.finish();
  }, []);
}

/** The report of a recipe (14b), with what this tramo has: its intro, its details and the pledge. */
function ReportBody() {
  const intl = useIntl();
  return (
    <>
      <p className={styles.intro}>{intl.formatMessage({ id: 'moderacion.reporte.intro' })}</p>
      <TextField
        labelId="moderacion.reporte.detalles"
        placeholderId="moderacion.reporte.detalles.placeholder"
        helpId="moderacion.reporte.detalles.ayuda"
        helpValues={{ max: 500 }}
        maxLength={500}
      />
      <p className={styles.pledge}>
        {intl.formatMessage({ id: 'moderacion.reporte.declaracion' })}
      </p>
    </>
  );
}

/**
 * As a page holds it: open when the story starts, closed by any of its ways, and opened by the
 * button that opens it in the recipe, «Reportar receta».
 */
function AsOnAPage() {
  const [open, setOpen] = useState(true);
  useSettledMotion();
  const close = () => {
    setOpen(false);
  };
  return (
    <>
      <Button
        variant="neutral"
        labelId="moderacion.reportar"
        values={{ tipo: 'receta' }}
        onClick={() => {
          setOpen(true);
        }}
      />
      <Sheet
        open={open}
        titleId="moderacion.reportar"
        titleValues={{ tipo: 'receta' }}
        onClose={close}
        actions={
          <>
            <Button variant="serious" labelId="moderacion.reporte.enviar" onClick={close} />
            <Button variant="neutral" labelId="comun.cancelar" onClick={close} />
          </>
        }
      >
        <ReportBody />
      </Sheet>
    </>
  );
}

// The bottom sheet of G2 § 0.2, as 14b draws it: «Reportar receta», with its handle, its close
// button, its content, «Enviar reporte», the serious button, and «Cancelar» under it, the
// secondary of the serious surfaces (G2 § 14), where the board draws a text button.
const meta = {
  title: 'Molecules/Sheet',
  component: AsOnAPage,
} satisfies Meta<typeof AsOnAPage>;

export default meta;

type Story = StoryObj<typeof meta>;

/** 14b: the focus on its title, as every sheet opens (D-SHEETFOCUS). */
export const Default: Story = {};

/**
 * The compact mode of G2 § 12 (`e` ≥ 1.5), which the script before the first paint marks on the
 * root: the sheet reaches `space.stack-md` from the top at most and scrolls, and the focus starts on
 * its title, as at every scale (D-SHEETTALL and D-SHEETFOCUS).
 */
export const Compact: Story = {
  beforeEach: () => {
    document.documentElement.dataset.textScale = 'compact';
    return () => {
      delete document.documentElement.dataset.textScale;
    };
  },
};
