import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useState } from 'react';

import type { MessageId } from '../../../i18n/message-ids';
import { Button } from '../../atoms/button/button';
import { TabBar } from '../tab-bar/tab-bar';
import { Toast, type ToastMessage } from './toast';
import styles from './toast.stories.module.css';

/** The sample alias of G2's board (PR-10). */
const ALIAS = '@pepe_fogones';

/**
 * Ends the motion of what has just come, so that a story shows the toast as it stays and axe reads
 * its final colors, not a frame of its fade. A new toast, from the buttons, shows the motion.
 */
function useSettledMotion() {
  useEffect(() => {
    for (const animation of document.getAnimations()) animation.finish();
  }, []);
}

/**
 * As a page holds it: the toast mounted with the page, showing «Has bloqueado a…» as 14d does, and
 * two buttons that show a new toast, each with a new id, as blocking and unblocking would. The page
 * places it `space.stack-lg` above what is at the bottom: the safe area, or the tab bar
 * (D-TOASTPLACE).
 */
function AsOnAPage({ aboveTheTabBar = false }: { aboveTheTabBar?: boolean }) {
  const [message, setMessage] = useState<ToastMessage>({
    id: 1,
    textId: 'moderacion.bloquear.hecho',
    values: { alias: ALIAS },
  });
  useSettledMotion();
  const show = (textId: MessageId) => {
    setMessage((shown) => ({ id: shown.id + 1, textId, values: { alias: ALIAS } }));
  };
  return (
    <div className={styles.page}>
      <div className={styles.actions}>
        <Button
          variant="neutral"
          labelId="moderacion.bloquear"
          values={{ alias: ALIAS }}
          onClick={() => {
            show('moderacion.bloquear.hecho');
          }}
        />
        <Button
          variant="neutral"
          labelId="moderacion.desbloquear"
          onClick={() => {
            show('moderacion.desbloquear.hecho');
          }}
        />
      </div>
      <div className={aboveTheTabBar ? styles.aboveTheTabBar : styles.aboveTheSafeArea}>
        <Toast message={message} />
      </div>
      {aboveTheTabBar && (
        <TabBar
          current="profile"
          hrefs={{
            explore: '#explorar',
            search: '#buscar',
            recipes: '#recetario',
            profile: '#perfil',
          }}
        />
      )}
    </div>
  );
}

// The toast of G2 § 0.2, «Has bloqueado a…» of 14d, in the colors of the serious button.
const meta = {
  title: 'Molecules/Toast',
  component: AsOnAPage,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof AsOnAPage>;

export default meta;

type Story = StoryObj<typeof meta>;

/** `space.stack-lg` above the bottom of the page and its safe area. */
export const Default: Story = {};

/** `space.stack-lg` above the tab bar, as 14d draws it over a page with one. */
export const AboveTheTabBar: Story = { args: { aboveTheTabBar: true } };
