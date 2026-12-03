import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import { Button } from '../../atoms/button/button';
import { RadioGroup } from '../../molecules/radio-group/radio-group';
import { TextField } from '../../molecules/text-field/text-field';
import { ScreenFocus } from '../../screen/screen-focus';
import { FormPage, FormPageGroup } from './form-page';
import styles from './form-page.stories.module.css';

/** What a story sets: the page, and whether its screen sends a form. */
type ScreenArgs = ComponentProps<typeof FormPage> & { sends?: boolean };

/**
 * As a screen has it: inside `ScreenFocus`, as `app.tsx` puts every screen, and inside the screen's
 * own form when it sends one (D-FORMPAGE). Here, sending it does nothing.
 */
function AsOnAScreen({ sends = true, ...page }: ScreenArgs) {
  const content = <FormPage {...page} />;
  return (
    <ScreenFocus>
      {sends ? (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          {content}
        </form>
      ) : (
        content
      )}
    </ScreenFocus>
  );
}

/** The details of the report of a recipe (14b), the field of these samples. */
function DetailsField() {
  return (
    <TextField
      labelId="moderacion.reporte.detalles"
      placeholderId="moderacion.reporte.detalles.placeholder"
      helpId="moderacion.reporte.detalles.ayuda"
      helpValues={{ max: 500 }}
      maxLength={500}
    />
  );
}

/** «Enviar reporte», the serious button of 14b, which sends the form of the screen. */
function SendButton() {
  return <Button type="submit" variant="serious" labelId="moderacion.reporte.enviar" />;
}

/** The report of a recipe (14b) as a page: its field, and then the pledge and its two buttons. */
function ReportGroups() {
  const intl = useIntl();
  return (
    <>
      <FormPageGroup>
        <DetailsField />
      </FormPageGroup>
      <FormPageGroup>
        <p className={styles.pledge}>
          {intl.formatMessage({ id: 'moderacion.reporte.declaracion' })}
        </p>
        <SendButton />
        <Button variant="neutral" size="detail" labelId="comun.cancelar" />
      </FormPageGroup>
    </>
  );
}

/** One choice of the accessibility settings (G2 § 14), which the page keeps while it is open. */
function Choice({
  legendId,
  helpId,
  labelId,
  values,
}: {
  legendId: MessageId;
  helpId?: MessageId;
  labelId: MessageId;
  values: readonly [string, ...string[]];
}) {
  const [value, setValue] = useState<string>(values[0]);
  return (
    <RadioGroup
      legendId={legendId}
      helpId={helpId}
      options={values.map((option) => ({ value: option, labelId, labelValues: { o: option } }))}
      value={value}
      onChange={setValue}
    />
  );
}

/**
 * Three sections, each a group, as the settings of c10 have them (D-FORMLAYOUT): here, the choices
 * of the accessibility settings, which apply at once and send no form.
 */
function SettingsGroups() {
  return (
    <>
      <FormPageGroup>
        <Choice
          legendId="accesibilidad.tema"
          labelId="accesibilidad.tema.opcion"
          values={['sistema', 'claro', 'oscuro']}
        />
      </FormPageGroup>
      <FormPageGroup>
        <Choice
          legendId="accesibilidad.contraste"
          helpId="accesibilidad.contraste.ayuda"
          labelId="accesibilidad.contraste.opcion"
          values={['sistema', 'normal', 'mas']}
        />
      </FormPageGroup>
      <FormPageGroup>
        <Choice
          legendId="accesibilidad.movimiento"
          helpId="accesibilidad.movimiento.ayuda"
          labelId="accesibilidad.movimiento.opcion"
          values={['sistema', 'completo', 'reducido']}
        />
      </FormPageGroup>
    </>
  );
}

// The form page of G2 § 15 (D-FORMLAYOUT and D-FORMPAGE), with the report of a recipe (14b) as its
// sample: the screens of § 15 bring their own texts with their tasks. Full screen, as a page.
const meta = {
  title: 'Templates/FormPage',
  component: AsOnAScreen,
  parameters: { layout: 'fullscreen' },
  args: {
    titleId: 'moderacion.reportar',
    titleValues: { tipo: 'receta' },
    leadId: 'moderacion.reporte.intro',
    children: <ReportGroups />,
  },
  argTypes: {
    titleId: { control: false },
    titleValues: { control: false },
    leadId: { control: false },
    leadValues: { control: false },
    children: { control: false },
    sends: { control: false },
  },
} satisfies Meta<typeof AsOnAScreen>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The title, its lead, and two groups: the field, and the buttons at the end. */
export const WithLead: Story = {};

/** The same page with no lead: the first group comes `space.stack-xl` under the title. */
export const WithoutLead: Story = { args: { leadId: undefined } };

/** One group, with the field and the button `space.stack-lg` apart. */
export const OneGroup: Story = {
  args: {
    children: (
      <FormPageGroup>
        <DetailsField />
        <SendButton />
      </FormPageGroup>
    ),
  },
};

/** Several groups, as the sections of the settings (c10), `space.stack-xl` apart. */
export const SeveralGroups: Story = {
  args: {
    sends: false,
    titleId: 'accesibilidad.titulo',
    titleValues: {},
    leadId: 'accesibilidad.nota',
    children: <SettingsGroups />,
  },
};
