import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState, type ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CodedError } from '../../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import iconButton from '../../../../../src/shared/ui/atoms/icon-button/icon-button.module.css';
import { Sheet } from '../../../../../src/shared/ui/molecules/sheet/sheet';
import { errorsWhile } from '../../errors-while';
import { clearPageStyles, moduleCss, rulesOf, STARTING_STYLE, stylePage } from '../../page-styles';

const TITLE = 'Reportar receta';
const INTRO = 'Cuéntanos qué pasa.';

/** The height of the sheet in these tests: a third of it is 200 px. */
const HEIGHT = 600;

/** The velocity that dismisses it, `motion.velocity.dismiss` (D-SWIPEVELOCITY), in px/ms. */
const DISMISS = '0.5';

type SheetProps = ComponentProps<typeof Sheet>;

/** 14b, «Reportar receta», with its intro as the body. */
function reporting(overrides: Partial<SheetProps> = {}): SheetProps {
  return {
    open: true,
    titleId: 'moderacion.reportar',
    titleValues: { tipo: 'receta' },
    onClose: vi.fn(),
    children: <p>{INTRO}</p>,
    ...overrides,
  };
}

function renderSheet(props: SheetProps) {
  return render(
    <AppIntlProvider>
      <Sheet {...props} />
    </AppIntlProvider>,
  );
}

/** As a page holds it: a button opens it, and closing it closes it. */
function Page() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
      >
        Reportar
      </button>
      <Sheet
        {...reporting({
          open,
          onClose: () => {
            setOpen(false);
          },
        })}
      />
    </>
  );
}

const sheetElement = () => screen.getByRole<HTMLDialogElement>('dialog');

/** The handle, the first thing in the sheet that assistive technology does not see. */
const handleOf = (sheet: HTMLElement) =>
  sheet.querySelector<HTMLElement>('[aria-hidden="true"]') as HTMLElement;

/** The header, which holds the title and the close button. */
const headerOf = (sheet: HTMLElement) =>
  within(sheet).getByRole('heading').parentElement as HTMLElement;

interface Press {
  clientY: number;
  /** When it happens, in ms, as the event's `timeStamp`. */
  time: number;
  pointerId?: number;
  button?: number;
}

/** A pointer event at a height and a time, as a finger or a mouse sends it. */
function pointer(type: string, { clientY, time, pointerId = 1, button = 0 }: Press) {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    clientY,
    pointerId,
    button,
  });
  Object.defineProperty(event, 'timeStamp', { value: time });
  return event;
}

/**
 * Drags from `from`, down the steps of `moves` (each a height and a time), and lets go where the
 * last one ends, at its time or at `releasedAt`, as a person drags the sheet by `from`.
 */
function drag(
  from: HTMLElement,
  moves: readonly (readonly [number, number])[],
  start = 100,
  releasedAt?: number,
) {
  fireEvent(from, pointer('pointerdown', { clientY: start, time: 0 }));
  for (const [clientY, time] of moves) fireEvent(from, pointer('pointermove', { clientY, time }));
  const [clientY, time] = moves.at(-1) ?? [start, 0];
  fireEvent(from, pointer('pointerup', { clientY, time: releasedAt ?? time }));
}

/** The rules of the module, as jsdom parses them, each with its media query or at-rule. */
const rules = () => rulesOf(moduleCss('molecules/sheet/sheet.module.css'));

function declared(selector: string, media?: string) {
  return rules().find((rule) => rule.selector === selector && rule.media === media)?.style;
}

/** A value with its spaces and line breaks collapsed. */
const oneLine = (value = '') => value.replaceAll(/\s+/g, ' ').trim();

beforeEach(() => {
  vi.spyOn(HTMLDialogElement.prototype, 'getBoundingClientRect').mockReturnValue({
    height: HEIGHT,
  } as DOMRect);
  stylePage('', {}, { 'motion.velocity.dismiss': DISMISS });
});

afterEach(() => {
  delete document.documentElement.dataset.textScale;
  clearPageStyles();
  vi.restoreAllMocks();
});

// G2 § 0.2 and § 0.5, 14b and the board's `.sheetp` and `.handle`, with the PO's decisions of
// 18/11/2026 and 19/11/2026 (D-OVERLAYCLOSE, D-SHEETSWIPE, D-SWIPEVELOCITY, D-OVERLAYBORDER,
// D-SHEETTALL, D-OVERLAYMOTION, D-SAFEAREA, D-HEADERICON, D-SMALLMEASURES, D-OVERLAYWIDTH and
// D-OVERLAYMEASURES).
describe('Sheet', () => {
  describe('as a modal', () => {
    it('is a modal dialog named by its title, with a button to close it', () => {
      const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');

      renderSheet(reporting());
      const sheet = sheetElement();

      expect(screen.getByRole('dialog', { name: TITLE })).toBe(sheet);
      expect(sheet.tagName).toBe('DIALOG');
      expect(showModal).toHaveBeenCalledOnce();
      expect(screen.getByRole('heading', { level: 2, name: TITLE }).tabIndex).toBe(-1);
      expect(sheet.textContent).toContain(INTRO);
    });

    // G2 § 14: the note under the title of the settings sheet describes the sheet, so the reader
    // says it when the sheet opens, with the title.
    it('is described by the note under its title, when it has one', () => {
      renderSheet(reporting({ descriptionId: 'accesibilidad.nota' }));
      const sheet = sheetElement();
      const note = document.getElementById(sheet.getAttribute('aria-describedby') ?? '');

      expect(note?.textContent).toBe(
        'Los cambios se aplican al momento y se guardan solo en este dispositivo. «Sistema» usa lo que ya tienes elegido en él.',
      );
      expect(headerOf(sheet).nextElementSibling?.firstElementChild).toBe(note);
    });

    it('describes nothing without a note', () => {
      renderSheet(reporting());

      expect(sheetElement().hasAttribute('aria-describedby')).toBe(false);
    });

    // D-HEADERICON: «Cerrar», Lucide's `x`, named from the catalog.
    it('names its close button «Cerrar», with the x of Lucide as its icon', () => {
      renderSheet(reporting());
      const close = screen.getByRole('button', { name: 'Cerrar' });

      expect(close.getAttribute('type')).toBe('button');
      expect(close.querySelector('svg')?.classList.contains('lucide-x')).toBe(true);
      expect(headerOf(sheetElement()).contains(close)).toBe(true);
    });

    it('stays out of the page while it is closed', () => {
      renderSheet(reporting({ open: false }));

      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('draws its handle, hidden from assistive technology', () => {
      renderSheet(reporting());
      const handle = handleOf(sheetElement());

      expect(handle.textContent).toBe('');
      expect(handle.nextElementSibling).toBe(headerOf(sheetElement()));
    });

    it('shows the actions that the page gives it, after its body', () => {
      renderSheet(reporting({ actions: <button type="button">Enviar reporte</button> }));
      const send = screen.getByRole('button', { name: 'Enviar reporte' });

      expect(send.parentElement?.previousElementSibling?.textContent).toBe(INTRO);
    });

    it('draws no place for actions when it has none', () => {
      renderSheet(reporting());

      expect(screen.getByText(INTRO).parentElement?.nextElementSibling).toBeNull();
    });
  });

  describe('the focus', () => {
    // D-SHEETFOCUS (PO, 19/11/2026): always on its title, as 14b, at every text scale. The rule of
    // «the option that changes nothing first» is the dialog's only.
    it('goes to its title when it opens, not to «Cerrar»', () => {
      renderSheet(reporting());

      expect(document.activeElement).toBe(screen.getByRole('heading', { name: TITLE }));
    });

    it('goes to its title in the compact mode too', () => {
      document.documentElement.dataset.textScale = 'compact';

      renderSheet(reporting());

      expect(document.activeElement).toBe(screen.getByRole('heading', { name: TITLE }));
    });

    it('goes to its title when its content does not fit and scrolls, too', () => {
      vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(900);
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);

      renderSheet(reporting());

      expect(document.activeElement).toBe(screen.getByRole('heading', { name: TITLE }));
    });

    it('goes back to what opened it when the page closes it', () => {
      render(
        <AppIntlProvider>
          <Page />
        </AppIntlProvider>,
      );
      const opener = screen.getByRole('button', { name: 'Reportar' });
      opener.focus();

      fireEvent.click(opener);
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.activeElement).toBe(opener);
    });
  });

  // D-OVERLAYCLOSE: Escape, the close button and the scrim; the page closes it.
  describe('closing', () => {
    it('asks the page to close it on Escape, and leaves the closing to the page', () => {
      const props = reporting();
      renderSheet(props);
      const escape = new Event('cancel', { cancelable: true });

      fireEvent(sheetElement(), escape);

      expect(props.onClose).toHaveBeenCalledOnce();
      expect(escape.defaultPrevented).toBe(true);
      expect(sheetElement().open).toBe(true);
    });

    it('asks the page to close it with its close button', () => {
      const props = reporting();
      renderSheet(props);

      fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));

      expect(props.onClose).toHaveBeenCalledOnce();
    });

    // The browser sends a press on the scrim, `::backdrop`, to the `<dialog>` itself.
    it('asks the page to close it when the scrim is pressed', () => {
      const props = reporting();
      renderSheet(props);
      const sheet = sheetElement();

      fireEvent(sheet, pointer('pointerdown', { clientY: 10, time: 0 }));
      fireEvent.click(sheet);

      expect(props.onClose).toHaveBeenCalledOnce();
    });

    it('stays open when a press inside it ends on the scrim, or a press inside it', () => {
      const props = reporting();
      renderSheet(props);
      const sheet = sheetElement();
      const intro = screen.getByText(INTRO);

      fireEvent(intro, pointer('pointerdown', { clientY: 300, time: 0 }));
      fireEvent.click(sheet);
      fireEvent(intro, pointer('pointerdown', { clientY: 300, time: 0 }));
      fireEvent.click(intro);

      expect(props.onClose).not.toHaveBeenCalled();
    });
  });

  // D-SHEETSWIPE and D-SWIPEVELOCITY: on release, more than a third of its height down, or a flick
  // down at `motion.velocity.dismiss` or faster, closes it; otherwise it goes back.
  describe('the drag', () => {
    it('follows the pointer down from the handle, and never above where it rests', () => {
      renderSheet(reporting());
      const sheet = sheetElement();
      const handle = handleOf(sheet);

      fireEvent(handle, pointer('pointerdown', { clientY: 100, time: 0 }));
      fireEvent(handle, pointer('pointermove', { clientY: 160, time: 300 }));
      expect(sheet.dataset.drag).toBe('dragging');
      expect(sheet.style.getPropertyValue('--sheet-drag')).toBe('60px');

      fireEvent(handle, pointer('pointermove', { clientY: 40, time: 600 }));
      expect(sheet.style.getPropertyValue('--sheet-drag')).toBe('0px');
    });

    it.each([
      ['the handle', handleOf],
      ['the header', headerOf],
    ])('closes it when dragged from %s more than a third of its height', (_from, from) => {
      const props = reporting();
      renderSheet(props);

      // 201 px in 2 s: slower than a flick, past a third of 600.
      drag(from(sheetElement()), [
        [200, 1000],
        [301, 2000],
      ]);

      expect(props.onClose).toHaveBeenCalledOnce();
    });

    it('goes back in motion.duration.fast when it is let go at a third or less, slowly', () => {
      const props = reporting();
      renderSheet(props);
      const sheet = sheetElement();

      // Exactly a third, 200 px, at 0.1 px/ms.
      drag(handleOf(sheet), [
        [200, 1000],
        [300, 2000],
      ]);

      expect(props.onClose).not.toHaveBeenCalled();
      expect(sheet.dataset.drag).toBe('settling');
      expect(sheet.style.getPropertyValue('--sheet-drag')).toBe('');
    });

    it('closes it when flicked down at motion.velocity.dismiss or faster, however short', () => {
      const props = reporting();
      renderSheet(props);

      // 20 px, then 10 px in 20 ms: 0.5 px/ms.
      drag(handleOf(sheetElement()), [
        [110, 100],
        [120, 120],
      ]);

      expect(props.onClose).toHaveBeenCalledOnce();
    });

    it('goes back when it is flicked slower than motion.velocity.dismiss, or up', () => {
      const props = reporting();
      renderSheet(props);

      // 10 px in 25 ms: 0.4 px/ms.
      drag(handleOf(sheetElement()), [
        [110, 100],
        [120, 125],
      ]);
      // Up, fast.
      drag(
        handleOf(sheetElement()),
        [
          [150, 100],
          [100, 110],
        ],
        140,
      );

      expect(props.onClose).not.toHaveBeenCalled();
    });

    // A finger that stops before it lets go has no speed left.
    it('goes back when a fast move stops before it is let go', () => {
      const props = reporting();
      renderSheet(props);

      // 10 px in 20 ms, then 80 ms still: 0.1 px/ms when it lets go.
      drag(
        handleOf(sheetElement()),
        [
          [110, 100],
          [120, 120],
        ],
        100,
        200,
      );

      expect(props.onClose).not.toHaveBeenCalled();
    });

    it('reads no velocity from two moves at the same time, and goes back', () => {
      const props = reporting();
      renderSheet(props);

      drag(handleOf(sheetElement()), [
        [110, 100],
        [150, 100],
      ]);

      expect(props.onClose).not.toHaveBeenCalled();
    });

    it('goes back when it is let go where it was taken', () => {
      const props = reporting();
      renderSheet(props);

      drag(handleOf(sheetElement()), []);

      expect(props.onClose).not.toHaveBeenCalled();
      expect(sheetElement().dataset.drag).toBe('settling');
    });

    it('goes back when the browser takes the pointer, wherever it is', () => {
      const props = reporting();
      renderSheet(props);
      const sheet = sheetElement();
      const handle = handleOf(sheet);

      fireEvent(handle, pointer('pointerdown', { clientY: 100, time: 0 }));
      fireEvent(handle, pointer('pointermove', { clientY: 500, time: 100 }));
      fireEvent(handle, pointer('pointercancel', { clientY: 500, time: 100 }));

      expect(props.onClose).not.toHaveBeenCalled();
      expect(sheet.dataset.drag).toBe('settling');
    });

    it('does nothing when the browser takes a pointer that drags nothing', () => {
      renderSheet(reporting());
      const sheet = sheetElement();

      fireEvent(sheet, pointer('pointercancel', { clientY: 500, time: 100 }));
      fireEvent(handleOf(sheet), pointer('pointerdown', { clientY: 100, time: 0 }));
      fireEvent(sheet, pointer('pointercancel', { clientY: 500, time: 100, pointerId: 2 }));

      expect(sheet.dataset.drag).toBe('dragging');
    });

    it('only starts on the handle or the header, never on its body or on its close button', () => {
      const props = reporting();
      renderSheet(props);
      const sheet = sheetElement();

      drag(screen.getByText(INTRO), [[500, 1000]]);
      drag(screen.getByRole('button', { name: 'Cerrar' }), [[500, 1000]]);

      expect(props.onClose).not.toHaveBeenCalled();
      expect(sheet.dataset.drag).toBeUndefined();
    });

    it('only follows the primary button and the pointer that took it', () => {
      const props = reporting();
      renderSheet(props);
      const sheet = sheetElement();
      const handle = handleOf(sheet);

      fireEvent(handle, pointer('pointerdown', { clientY: 100, time: 0, button: 2 }));
      expect(sheet.dataset.drag).toBeUndefined();
      fireEvent(handle, pointer('pointerdown', { clientY: 100, time: 0 }));
      fireEvent(handle, pointer('pointermove', { clientY: 500, time: 100, pointerId: 2 }));
      fireEvent(handle, pointer('pointerup', { clientY: 500, time: 100, pointerId: 2 }));

      expect(sheet.style.getPropertyValue('--sheet-drag')).toBe('');
      expect(props.onClose).not.toHaveBeenCalled();
      expect(sheet.dataset.drag).toBe('dragging');
    });

    it('starts again from where it rests when it opens again', () => {
      const { rerender } = renderSheet(reporting());
      const sheet = sheetElement();
      fireEvent(handleOf(sheet), pointer('pointerdown', { clientY: 100, time: 0 }));
      fireEvent(handleOf(sheet), pointer('pointermove', { clientY: 400, time: 100 }));

      for (const open of [false, true]) {
        rerender(
          <AppIntlProvider>
            <Sheet {...reporting({ open })} />
          </AppIntlProvider>,
        );
      }

      expect(sheet.dataset.drag).toBeUndefined();
      expect(sheet.style.getPropertyValue('--sheet-drag')).toBe('');
    });

    it('fails with a coded error when the velocity of G1 cannot be read', () => {
      clearPageStyles();
      renderSheet(reporting());

      const errors = errorsWhile(() => {
        drag(handleOf(sheetElement()), [[110, 100]]);
      });

      expect(errors).toHaveLength(1);
      expect(errors[0]).toBeInstanceOf(CodedError);
      expect((errors[0] as CodedError).code).toBe(CODES.TOKEN_UNREADABLE);
    });
  });

  describe('its styles', () => {
    // D-OVERLAYBORDER, D-OVERLAYMEASURES, D-SAFEAREA and the board's `.sheetp`.
    it('draws the sheet with the tokens of G1', () => {
      const panel = declared('.panel');

      expect(panel?.getPropertyValue('background')).toBe('var(--cc-color-surface-raised)');
      expect(panel?.getPropertyValue('border')).toBe(
        'var(--cc-overlay-border-width) solid var(--cc-color-overlay-border)',
      );
      expect(oneLine(panel?.getPropertyValue('border-radius'))).toBe(
        'var(--cc-radius-card) var(--cc-radius-card) 0 0',
      );
      expect(panel?.getPropertyValue('padding-top')).toBe('var(--cc-space-stack-sm)');
      expect(panel?.getPropertyValue('padding-inline')).toBe('var(--cc-space-gutter)');
      expect(oneLine(panel?.getPropertyValue('padding-bottom'))).toBe(
        'calc(var(--cc-space-stack-lg) + env(safe-area-inset-bottom))',
      );
      expect(panel?.getPropertyValue('gap')).toBe('var(--cc-space-stack-md)');
      expect(oneLine(panel?.getPropertyValue('max-height'))).toBe(
        'calc(100dvh - var(--cc-space-stack-md))',
      );
      expect(panel?.getPropertyValue('overflow-y')).toBe('auto');
      expect(declared('.sheet')?.getPropertyValue('max-width')).toBe('var(--cc-overlay-max-width)');
      expect(declared('.body')?.getPropertyValue('gap')).toBe('var(--cc-space-stack-md)');
      expect(declared('.actions')?.getPropertyValue('gap')).toBe('var(--cc-space-stack-sm)');
      expect(declared('.sheet::backdrop')?.getPropertyValue('background')).toBe(
        'var(--cc-color-scrim-modal)',
      );
    });

    // D-SMALLMEASURES and D-OVERLAYMEASURES: 40 × 5, `radius.chip`, `border.strong`, and
    // `space.stack-2xs` under it. The drag starts there and in the header, so the browser does not
    // scroll with it.
    it('draws the handle with its tokens, and lets the drag start on it and on the header', () => {
      const handle = declared('.handle');

      expect(handle?.getPropertyValue('width')).toBe('var(--cc-sheet-handle-width)');
      expect(handle?.getPropertyValue('height')).toBe('var(--cc-sheet-handle-height)');
      expect(handle?.getPropertyValue('border-radius')).toBe('var(--cc-radius-chip)');
      expect(handle?.getPropertyValue('background')).toBe('var(--cc-color-border-strong)');
      expect(oneLine(handle?.getPropertyValue('margin'))).toBe('0 auto var(--cc-space-stack-2xs)');
      expect(handle?.getPropertyValue('touch-action')).toBe('none');
      expect(declared('.header')?.getPropertyValue('touch-action')).toBe('none');
    });

    // D-HEADERICON and D-HEADERICONSTATE: its close button is the header icon button of G2 § 0.2,
    // `IconButton`, which draws it and its states, so the sheet has none of its own.
    it('closes with IconButton, the header icon button, and has no states of its own', () => {
      renderSheet(reporting());
      const all = rules();

      expect(screen.getByRole('button', { name: 'Cerrar' }).className).toBe(iconButton.button);
      expect(all.filter(({ selector }) => selector.includes(':hover'))).toEqual([]);
      expect(all.filter(({ selector }) => selector.includes(':active'))).toEqual([]);
      expect(all.filter(({ selector }) => selector.includes('.close'))).toEqual([]);
    });

    // The title takes the focus when the sheet opens (D-SHEETFOCUS), in the `h2` role of G1 § 4.
    it('draws its title in h2, with the focus ring of G1', () => {
      expect(declared('.title:focus-visible')?.getPropertyValue('outline')).toBe(
        'var(--cc-focus-width) solid var(--cc-color-focus-ring)',
      );
      expect(
        declared('[data-contrast="more"] .title:focus-visible')?.getPropertyValue('outline-width'),
      ).toBe('var(--cc-focus-width-contrast-more)');
      expect(declared('.title')?.getPropertyValue('font-size')).toBe(
        'var(--cc-typography-h2-font-size)',
      );
    });

    // G2 § 14: the note under the title in `body-sm` and `text.secondary`, as the intro of 14b.
    it('draws the note under its title in body-sm and text.secondary', () => {
      const note = declared('.description');

      expect(note?.getPropertyValue('margin')).toBe('0px');
      expect(note?.getPropertyValue('color')).toBe('var(--cc-color-text-secondary)');
      expect(note?.getPropertyValue('font-size')).toBe('var(--cc-typography-body-sm-font-size)');
      expect(note?.getPropertyValue('line-height')).toBe(
        'var(--cc-typography-body-sm-line-height)',
      );
    });

    // D-OVERLAYMOTION and D-SHEETSWIPE: up from below in `slow`, down in `base`, back in `fast`,
    // with the standard curve; with reduced motion it only fades, as the tokens give.
    it('slides up in slow, down in base, and back in fast, and only fades with reduced motion', () => {
      const closed = declared('.sheet');
      const open = declared('.sheet[open]');

      // jsdom writes `0 100%` as `0px 100%`.
      expect(closed?.getPropertyValue('translate')).toBe('0px 100%');
      expect(closed?.getPropertyValue('transition-duration')).toBe(
        'var(--cc-motion-duration-base)',
      );
      expect(closed?.getPropertyValue('transition-timing-function')).toBe(
        'var(--cc-motion-easing-standard)',
      );
      expect(open?.getPropertyValue('translate')).toBe('0 var(--sheet-drag, 0px)');
      expect(open?.getPropertyValue('transition-duration')).toBe('var(--cc-motion-duration-slow)');
      expect(declared('.sheet[open]', STARTING_STYLE)?.getPropertyValue('translate')).toBe(
        '0px 100%',
      );
      expect(
        declared('.sheet[open][data-drag="dragging"]')?.getPropertyValue('transition-property'),
      ).toBe('none');
      expect(
        declared('.sheet[open][data-drag="settling"]')?.getPropertyValue('transition-duration'),
      ).toBe('var(--cc-motion-duration-fast)');
      const reduced = declared('[data-motion="reduce"] .sheet');
      expect(reduced?.getPropertyValue('translate')).toBe('0 var(--sheet-drag, 0px)');
      expect(reduced?.getPropertyValue('opacity')).toBe('0');
      expect(declared('[data-motion="reduce"] .sheet[open]')?.getPropertyValue('opacity')).toBe(
        '1',
      );
    });
  });

  // b3 and b8 of M4.
  it('keeps its buttons in sight only if the page asks for it, and never with large text', () => {
    const rules = rulesOf(moduleCss('molecules/sheet/sheet.module.css'));
    const position = (selector: string) =>
      rules.find((rule) => rule.selector === selector)?.style.position;
    const footOf = (props: Partial<SheetProps>) => {
      const { unmount } = renderSheet(
        reporting({ actions: <button type="button">Enviar</button>, ...props }),
      );
      const foot = screen.getByRole('button', { name: 'Enviar' }).parentElement?.className;
      unmount();
      return foot;
    };

    expect(footOf({ pinnedActions: true })).not.toBe(footOf({}));
    expect(position('.pinned')).toBe('sticky');
    expect(position('[data-text-scale="compact"] .pinned')).toBe('static');
  });
});
