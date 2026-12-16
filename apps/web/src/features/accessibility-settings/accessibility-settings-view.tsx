import type {
  AccessibilityChoices,
  ContrastChoice,
  MotionChoice,
  TextScale,
  ThemeChoice,
} from '../../shared/preferences/accessibility-preferences';
import { RadioGroup, type RadioOption } from '../../shared/ui/molecules/radio-group/radio-group';
import { Sheet } from '../../shared/ui/molecules/sheet/sheet';

/** One setting of ACC-1, by its name in the choices. */
export type Setting = keyof AccessibilityChoices;

/** The steps of the text size (D-ACCSIZE), written as percentages; 100 % is the browser's own. */
const TEXT_SCALES: readonly RadioOption<TextScale>[] = ([1, 1.25, 1.5, 1.75, 2] as const).map(
  (escala) => ({ value: escala, labelId: 'accesibilidad.tamano.opcion', labelValues: { escala } }),
);

/** Each setting with «Sistema» first, its default and the way back (D-ACCSYSTEM). */
const CONTRASTS: readonly RadioOption<ContrastChoice>[] = [
  { value: 'system', labelId: 'accesibilidad.contraste.opcion', labelValues: { o: 'sistema' } },
  { value: 'normal', labelId: 'accesibilidad.contraste.opcion', labelValues: { o: 'normal' } },
  { value: 'more', labelId: 'accesibilidad.contraste.opcion', labelValues: { o: 'mas' } },
];

const MOTIONS: readonly RadioOption<MotionChoice>[] = [
  { value: 'system', labelId: 'accesibilidad.movimiento.opcion', labelValues: { o: 'sistema' } },
  { value: 'full', labelId: 'accesibilidad.movimiento.opcion', labelValues: { o: 'completo' } },
  { value: 'reduce', labelId: 'accesibilidad.movimiento.opcion', labelValues: { o: 'reducido' } },
];

const THEMES: readonly RadioOption<ThemeChoice>[] = [
  { value: 'system', labelId: 'accesibilidad.tema.opcion', labelValues: { o: 'sistema' } },
  { value: 'light', labelId: 'accesibilidad.tema.opcion', labelValues: { o: 'claro' } },
  { value: 'dark', labelId: 'accesibilidad.tema.opcion', labelValues: { o: 'oscuro' } },
];

interface AccessibilitySettingsViewProps {
  /** Whether the sheet is open. The page decides. */
  open: boolean;
  /** The choices that the radios show: what the person chose last. */
  choices: AccessibilityChoices;
  /** Receives each setting and the value that a press or an arrow key chooses for it. */
  onChange: <Name extends Setting>(setting: Name, value: AccessibilityChoices[Name]) => void;
  /** A person asked to close the sheet. */
  onClose: () => void;
  /**
   * Whether a person is signed in, so the choices also go to their account (D-ACCSYNC): the note
   * says so with `accesibilidad.nota.cuenta` instead of `accesibilidad.nota` (G2 § 14 and § 15).
   */
  withAccount?: boolean | undefined;
}

/**
 * The accessibility settings sheet of G2 § 14 (D-ACCSHEET): the sheet of G2 § 0.2, titled
 * «Accesibilidad», with the note under its title and one radio group per setting, in the order of
 * the lámina: text size first, because it is what people need most to read the rest, then contrast,
 * motion and theme. There is no «Guardar»: each choice goes to the page at once, which applies it.
 * It shows what it receives by props and asks for nothing (ADR-0004).
 */
export function AccessibilitySettingsView({
  open,
  choices,
  onChange,
  onClose,
  withAccount = false,
}: AccessibilitySettingsViewProps) {
  return (
    <Sheet
      open={open}
      titleId="accesibilidad.titulo"
      descriptionId={withAccount ? 'accesibilidad.nota.cuenta' : 'accesibilidad.nota'}
      onClose={onClose}
    >
      <RadioGroup
        legendId="accesibilidad.tamano"
        helpId="accesibilidad.tamano.ayuda"
        options={TEXT_SCALES}
        value={choices.textScale}
        onChange={(value) => {
          onChange('textScale', value);
        }}
      />
      <RadioGroup
        legendId="accesibilidad.contraste"
        helpId="accesibilidad.contraste.ayuda"
        options={CONTRASTS}
        value={choices.contrast}
        onChange={(value) => {
          onChange('contrast', value);
        }}
      />
      <RadioGroup
        legendId="accesibilidad.movimiento"
        helpId="accesibilidad.movimiento.ayuda"
        options={MOTIONS}
        value={choices.motion}
        onChange={(value) => {
          onChange('motion', value);
        }}
      />
      <RadioGroup
        legendId="accesibilidad.tema"
        options={THEMES}
        value={choices.theme}
        onChange={(value) => {
          onChange('theme', value);
        }}
      />
    </Sheet>
  );
}
