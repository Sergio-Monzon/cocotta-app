import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps, ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { CodedError } from '../../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { Switch } from '../../../../../src/shared/ui/molecules/switch/switch';
import { errorsWhile } from '../../errors-while';
import { moduleCss, rulesOf } from '../../page-styles';

/** «Racha en riesgo», the switch of the streak warning in Perfil › Tu racha (G2, 18a). */
const STREAK = {
  labelId: 'racha.riesgo.ajuste',
  helpId: 'racha.riesgo.ajuste.ayuda',
} as const;

const LABEL = 'Racha en riesgo';
const HELP = 'Como mucho un aviso por semana, si aún no has cocinado.';

function renderSwitch(control: ReactElement) {
  render(<AppIntlProvider>{control}</AppIntlProvider>);
  return screen.getByRole('switch');
}

/** The rules of the module, as jsdom parses them, each with its media query. */
const rules = () => rulesOf(moduleCss('molecules/switch/switch.module.css'));

function declared(selector: string, media?: string) {
  return rules().find((rule) => rule.selector === selector && rule.media === media)?.style;
}

// G2 § 0.2 and § 5 (PR-18), the board's `.switch` and `.swt`, and the PO's decisions of
// 17/11/2026 (D-CHECK, D-SWITCHOFF, D-CONTROLSIZES, D-CONTROLSTATES, D-INACTIVE and D-SWITCHNAME).
describe('Switch', () => {
  // D-SWITCHNAME: its name is its visible label, and its help text describes it.
  it('is a switch named by its visible label and described by its help text', () => {
    const control = renderSwitch(<Switch {...STREAK} />);
    const label = document.getElementById(control.getAttribute('aria-labelledby') ?? '');

    expect(screen.getByRole('switch', { name: LABEL, description: HELP })).toBe(control);
    expect(label?.textContent).toBe(LABEL);
    expect(label?.contains(control)).toBe(false);
    expect(control.hasAttribute('aria-label')).toBe(false);
  });

  it('points to nothing when it has no help text', () => {
    const control = renderSwitch(<Switch labelId="racha.riesgo.ajuste" />);

    expect(screen.getByRole('switch', { name: LABEL })).toBe(control);
    expect(control.hasAttribute('aria-describedby')).toBe(false);
  });

  it('is a plain button, so that it never sends a form by accident', () => {
    const control = renderSwitch(<Switch {...STREAK} />);

    expect(control.tagName).toBe('BUTTON');
    expect(control.getAttribute('type')).toBe('button');
  });

  // D-SWITCHOFF: off, no icon.
  it('is off unless the page turns it on, and then shows no check', () => {
    const control = renderSwitch(<Switch {...STREAK} />);

    expect(control.getAttribute('aria-checked')).toBe('false');
    expect(control.querySelector('svg')).toBeNull();
  });

  // D-CHECK: on, Lucide's `check`, decorative because the state is already said.
  it('shows the check of Lucide when it is on, out of its name', () => {
    const control = renderSwitch(<Switch {...STREAK} checked onChange={vi.fn()} />);
    const check = control.querySelector('svg');

    expect(control.getAttribute('aria-checked')).toBe('true');
    expect(check?.classList.contains('lucide-check')).toBe(true);
    expect(check?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.getByRole('switch', { name: LABEL, checked: true })).toBe(control);
  });

  it('tells the page the state that a press asks for, without changing on its own', () => {
    const onChange = vi.fn();
    const control = renderSwitch(<Switch {...STREAK} onChange={onChange} />);

    fireEvent.click(control);

    expect(onChange).toHaveBeenCalledExactlyOnceWith(true);
    expect(control.getAttribute('aria-checked')).toBe('false');
  });

  it('asks to be turned off when it is pressed while on', () => {
    const onChange = vi.fn();
    const control = renderSwitch(<Switch {...STREAK} checked onChange={onChange} />);

    fireEvent.click(control);

    expect(onChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  // From the review of M1 tramo 8, as `TextField`: a state from the page that no press can change.
  describe('given its state with no way to tell the page of a press', () => {
    /** Props that only an untyped caller can send. */
    const untyped = (props: Record<string, unknown>) =>
      ({ ...STREAK, ...props }) as unknown as ComponentProps<typeof Switch>;

    it.each([true, false])(
      'fails with a coded error when it gets checked=%s but no onChange',
      (checked) => {
        const stuck = untyped({ checked });

        expect(() => renderSwitch(<Switch {...stuck} />)).toThrow(CodedError);
        expect(() => renderSwitch(<Switch {...stuck} />)).toThrow(
          CODES.SWITCH_CHECKED_WITHOUT_ON_CHANGE,
        );
      },
    );

    it('stays off and fails nothing when it is pressed with neither of the two', () => {
      const control = renderSwitch(<Switch {...STREAK} />);

      expect(errorsWhile(() => fireEvent.click(control))).toEqual([]);
      expect(control.getAttribute('aria-checked')).toBe('false');
    });
  });

  // D-INACTIVE: like G2's focusable inactive button.
  describe('while inactive', () => {
    it('stays focusable, says that it is inactive, and does not change when pressed', () => {
      const onChange = vi.fn();
      const control = renderSwitch(<Switch {...STREAK} checked inactive onChange={onChange} />);

      control.focus();
      fireEvent.click(control);

      expect(document.activeElement).toBe(control);
      expect(control.hasAttribute('disabled')).toBe(false);
      expect(control.getAttribute('aria-disabled')).toBe('true');
      expect(onChange).not.toHaveBeenCalled();
    });

    it('looks like every inactive control: a dashed track on surface.alt, with text.secondary', () => {
      expect(declared('.switch[aria-disabled="true"] .track')?.getPropertyValue('background')).toBe(
        'var(--cc-color-surface-alt)',
      );
      expect(
        declared('.switch[aria-disabled="true"] .track::before')?.getPropertyValue('border-style'),
      ).toBe('dashed');
      expect(declared('.switch[aria-disabled="true"] .thumb')?.getPropertyValue('background')).toBe(
        'var(--cc-color-text-secondary)',
      );
      expect(declared('.switch[aria-disabled="true"] .check')?.getPropertyValue('color')).toBe(
        'var(--cc-color-text-secondary)',
      );
      expect(declared('.inactive .label')?.getPropertyValue('color')).toBe(
        'var(--cc-color-text-secondary)',
      );
    });
  });

  // G2 § 0.2 and D-CONTROLSIZES: 52 × 32 in px, so it does not grow with the text, in a touch area
  // of 44, with a thumb of 26 at 3 px from the track.
  it('draws its track and its thumb with the tokens of G1', () => {
    const control = declared('.switch');
    const track = declared('.track');
    const thumb = declared('.thumb');
    const inset = 'calc((var(--cc-switch-height) - var(--cc-switch-thumb-size)) / 2)';

    expect(control?.getPropertyValue('min-width')).toBe('var(--cc-switch-width)');
    expect(control?.getPropertyValue('min-height')).toBe('var(--cc-switch-hit-height)');
    expect(track?.getPropertyValue('width')).toBe('var(--cc-switch-width)');
    expect(track?.getPropertyValue('height')).toBe('var(--cc-switch-height)');
    expect(track?.getPropertyValue('border-radius')).toBe('var(--cc-radius-chip)');
    expect(thumb?.getPropertyValue('width')).toBe('var(--cc-switch-thumb-size)');
    expect(thumb?.getPropertyValue('height')).toBe('var(--cc-switch-thumb-size)');
    expect(thumb?.getPropertyValue('top')).toBe(inset);
    expect(thumb?.getPropertyValue('left')).toBe(inset);
  });

  // D-SWITCHOFF: a `surface.alt` track with an inner border of 1.5 `border.strong`, and a
  // `text.secondary` thumb.
  it('draws the off switch with its track, its inner border and its thumb', () => {
    expect(declared('.track')?.getPropertyValue('background')).toBe('var(--cc-color-surface-alt)');
    expect(declared('.track::before')?.getPropertyValue('border')).toBe(
      'var(--cc-border-width-control) solid var(--cc-color-border-strong)',
    );
    expect(declared('.track::before')?.getPropertyValue('inset')).toBe('0px');
    expect(declared('.thumb')?.getPropertyValue('background')).toBe(
      'var(--cc-color-text-secondary)',
    );
  });

  // G2 § 0.2: the colors of the primary button, with the thumb at the other end and the check. The
  // check is `switch.check-size`, fixed in px like the rest of the switch (D-SWITCHCHECK), where the
  // thumb is when off.
  it('draws the on switch in the brand, with the thumb at the end and the check at switch.check-size', () => {
    const atTheStart = 'calc((var(--cc-switch-height) - var(--cc-switch-check-size)) / 2)';
    const on = '.switch[aria-checked="true"]';

    expect(declared(`${on} .track`)?.getPropertyValue('background')).toBe(
      'var(--cc-color-brand-primary)',
    );
    expect(declared(`${on} .track::before`)?.getPropertyValue('border-color')).toBe(
      'var(--cc-color-brand-primary-border)',
    );
    expect(declared(`${on} .thumb`)?.getPropertyValue('background')).toBe(
      'var(--cc-color-brand-on-primary)',
    );
    expect(declared(`${on} .thumb`)?.getPropertyValue('transform')).toBe(
      'translateX(calc(var(--cc-switch-width) - var(--cc-switch-height)))',
    );
    expect(declared('.check')?.getPropertyValue('font-size')).toBe('var(--cc-switch-check-size)');
    expect(declared('.check')?.getPropertyValue('top')).toBe(atTheStart);
    expect(declared('.check')?.getPropertyValue('left')).toBe(atTheStart);
    expect(declared('.check')?.getPropertyValue('color')).toBe('var(--cc-color-brand-on-primary)');
  });

  // G1 § 6: the thumb moves in `motion.duration.fast` with the standard curve, which the tokens of
  // reduced motion take to 0.
  it('moves its thumb with the motion tokens of G1', () => {
    const thumb = declared('.thumb');

    expect(thumb?.getPropertyValue('transition-property')).toBe('transform');
    expect(thumb?.getPropertyValue('transition-duration')).toBe('var(--cc-motion-duration-fast)');
    expect(thumb?.getPropertyValue('transition-timing-function')).toBe(
      'var(--cc-motion-easing-standard)',
    );
  });

  // D-CONTROLSTATES and D-STATETOKENS. jsdom has no `:hover` or `:active`, so these read the rules
  // of the module; `pnpm test:stories` checks them in Chromium.
  describe('on hover and when pressed', () => {
    const ACTIVE = ':not([aria-disabled="true"])';

    it('takes the hover color of the primary button when on, and the hover border of a control when off', () => {
      const hovering = rules().filter((rule) => rule.selector.includes(':hover'));

      expect(
        hovering.map(({ selector, media, style }) => [
          selector,
          media,
          style.getPropertyValue('background') || style.getPropertyValue('border-color'),
        ]),
      ).toEqual([
        [
          `.switch[aria-checked="true"]:hover${ACTIVE} .track`,
          '(hover: hover)',
          'var(--cc-color-brand-primary-hover)',
        ],
        [
          `.switch[aria-checked="false"]:hover${ACTIVE} .track::before`,
          '(hover: hover)',
          'var(--cc-color-control-border-hover)',
        ],
      ]);
    });

    it('takes the pressed colors when pressed, after the hover, and sinks 1 px', () => {
      const all = rules();
      const lastHover = all.findLastIndex((rule) => rule.selector.includes(':hover'));
      const on = all.findIndex(
        (rule) => rule.selector === `.switch[aria-checked="true"]:active${ACTIVE} .track`,
      );
      const off = all.findIndex(
        (rule) => rule.selector === `.switch[aria-checked="false"]:active${ACTIVE} .track::before`,
      );

      expect(all[on]?.style.getPropertyValue('background')).toBe(
        'var(--cc-color-brand-primary-pressed)',
      );
      expect(all[off]?.style.getPropertyValue('border-color')).toBe(
        'var(--cc-color-control-border-pressed)',
      );
      expect(Math.min(on, off)).toBeGreaterThan(lastHover);
      expect(declared(`.switch:active${ACTIVE}`)?.getPropertyValue('transform')).toBe(
        'translateY(var(--cc-button-pressed-offset))',
      );
    });
  });

  // G1 § 3.5, around the track, so that it follows its shape.
  it('shows the focus ring of G1 around its track, wider in the 7:1 themes', () => {
    expect(declared('.switch:focus-visible')?.getPropertyValue('outline-style')).toBe('none');
    expect(declared('.switch:focus-visible .track')?.getPropertyValue('outline')).toBe(
      'var(--cc-focus-width) solid var(--cc-color-focus-ring)',
    );
    expect(
      declared('[data-contrast="more"] .switch:focus-visible .track')?.getPropertyValue(
        'outline-width',
      ),
    ).toBe('var(--cc-focus-width-contrast-more)');
  });
});
