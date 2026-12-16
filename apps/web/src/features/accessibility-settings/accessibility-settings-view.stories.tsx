import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useState } from 'react';

import type { AccessibilityChoices } from '../../shared/preferences/accessibility-preferences';
import { AccessibilitySettingsView, type Setting } from './accessibility-settings-view';

/**
 * Ends the motion of what has just opened, so that a story shows the sheet as it stays open and axe
 * reads its final colors, not a frame of its way up.
 */
function useSettledMotion() {
  useEffect(() => {
    for (const animation of document.getAnimations()) animation.finish();
  }, []);
}

/**
 * The sheet open, as the page holds it, with the radios following each press. It does not apply
 * the choices: in Storybook, the toolbar sets the theme and the motion of the page.
 */
function Open({
  choices: initial,
  withAccount = false,
}: {
  choices: AccessibilityChoices;
  withAccount?: boolean;
}) {
  const [choices, setChoices] = useState(initial);
  useSettledMotion();
  return (
    <AccessibilitySettingsView
      open
      choices={choices}
      withAccount={withAccount}
      onChange={(setting: Setting, value) => {
        setChoices((current) => ({ ...current, [setting]: value }));
      }}
      onClose={() => undefined}
    />
  );
}

// The accessibility settings sheet of G2 § 14, which the header button «Accesibilidad» opens.
const meta = {
  title: 'Features/AccessibilitySettings',
  component: Open,
  args: { choices: { theme: 'system', contrast: 'system', motion: 'system', textScale: 1 } },
  argTypes: { choices: { control: false }, withAccount: { control: false } },
} satisfies Meta<typeof Open>;

export default meta;

type Story = StoryObj<typeof meta>;

/** As it first opens: every setting on «Sistema», and the text at 100 %. */
export const Default: Story = {};

/** With an explicit choice in every group. */
export const Chosen: Story = {
  args: { choices: { theme: 'dark', contrast: 'more', motion: 'reduce', textScale: 1.5 } },
};

/** With a session: the note says that the choices go to the account (D-ACCSYNC). */
export const WithAccount: Story = {
  args: { withAccount: true },
};
