import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId, useState, type ComponentProps } from 'react';
import { FormattedMessage } from 'react-intl';

import { OnboardingOptions, type OnboardingOption } from './onboarding-options';
import styles from './onboarding-options.stories.module.css';

/** The two options of the question, in their fixed order (G2 § 4, 17a and 17b). */
const OPTIONS: readonly OnboardingOption[] = [
  {
    value: 'gusto',
    labelId: 'onboarding.opcion',
    helpId: 'onboarding.opcion.ayuda',
    values: { o: 'gusto' },
  },
  {
    value: 'diario',
    labelId: 'onboarding.opcion',
    helpId: 'onboarding.opcion.ayuda',
    values: { o: 'diario' },
  },
];

/**
 * As the screen holds them: under its title, the question, which names the group, and choosing as
 * the person presses. The error of 17a and «Continuar» are the screen's, in its footer.
 */
function Question(args: ComponentProps<typeof OnboardingOptions>) {
  const [value, setValue] = useState(args.value);
  const questionId = useId();
  return (
    <div>
      <h1 id={questionId} className={styles.question}>
        <FormattedMessage id="onboarding.pregunta" />
      </h1>
      <OnboardingOptions {...args} aria-labelledby={questionId} value={value} onChange={setValue} />
    </div>
  );
}

const meta = {
  title: 'Molecules/OnboardingOptions',
  component: OnboardingOptions,
  args: { 'aria-labelledby': 'question', options: OPTIONS },
  argTypes: { 'aria-labelledby': { control: false }, options: { control: false } },
  render: (args) => <Question {...args} />,
} satisfies Meta<typeof OnboardingOptions>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The question unanswered (17a): nothing preselected nor recommended. */
export const Default: Story = {};

/** «A diario o de forma profesional» chosen (17b): a wider brand border and a dot. */
export const Chosen: Story = { args: { value: 'diario' } };

/** The focus ring of G1 § 3.5 on the first option, where the Tab key stops while none is chosen. */
export const Focused: Story = {
  play: ({ canvasElement }) => {
    canvasElement.querySelector<HTMLElement>('[role="radio"]')?.focus();
  },
};

/** Inactive but focusable, like every inactive control of G2 (D-INACTIVE). */
export const Inactive: Story = { args: { inactive: true } };

export const InactiveChosen: Story = { args: { inactive: true, value: 'diario' } };

/** On the three surfaces where G1 measures the border of a control: page, alternate and sheet. */
export const OnSurfaces: Story = {
  render: (args) => (
    <div className={styles.surfaces}>
      <div className={styles.default}>
        <Question {...args} />
      </div>
      <div className={styles.alt}>
        <Question {...args} value="diario" />
      </div>
      <div className={styles.raised}>
        <Question {...args} />
      </div>
    </div>
  ),
};
