import { fireEvent, render, screen } from '@testing-library/react';
import { useState, type ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CodedError } from '../../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import buttonStyles from '../../../../../src/shared/ui/atoms/button/button.module.css';
import { Dialog } from '../../../../../src/shared/ui/molecules/dialog/dialog';
import styles from '../../../../../src/shared/ui/molecules/dialog/dialog.module.css';
import { moduleCss, rulesOf, STARTING_STYLE } from '../../page-styles';

const ALIAS = '@pepe_fogones';
const TITLE = `¿Bloquear a ${ALIAS}?`;
const NOTE = 'Bloquear no es reportar. Si algo incumple las normas, repórtalo también.';

type DialogProps = ComponentProps<typeof Dialog>;

/** 14c, «¿Bloquear a…?»: «Cancelar», the option that changes nothing, and «Bloquear», serious. */
function blocking(overrides: Partial<DialogProps> = {}): DialogProps {
  return {
    open: true,
    titleId: 'moderacion.bloquear.dialogo.titulo',
    titleValues: { alias: ALIAS },
    cancelId: 'comun.cancelar',
    onCancel: vi.fn(),
    confirmId: 'moderacion.bloquear.confirmar',
    confirmVariant: 'serious',
    onConfirm: vi.fn(),
    children: <p>{NOTE}</p>,
    ...overrides,
  };
}

function renderDialog(props: DialogProps) {
  return render(
    <AppIntlProvider>
      <Dialog {...props} />
    </AppIntlProvider>,
  );
}

/** As a page holds it: a button opens it, and its cancel closes it. */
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
        Bloquear
      </button>
      <Dialog
        {...blocking({
          open,
          onCancel: () => {
            setOpen(false);
          },
        })}
      />
    </>
  );
}

const dialogElement = () => screen.getByRole('alertdialog');

/** The rules of the module, as jsdom parses them, each with its media query or at-rule. */
const rules = () => rulesOf(moduleCss('molecules/dialog/dialog.module.css'));

function declared(selector: string, media?: string) {
  return rules().find((rule) => rule.selector === selector && rule.media === media)?.style;
}

/** A value with its spaces and line breaks collapsed. */
const oneLine = (value = '') => value.replaceAll(/\s+/g, ' ').trim();

afterEach(() => {
  delete document.documentElement.dataset.textScale;
  vi.restoreAllMocks();
});

// G2 § 0.2 and § 0.5, 14c, 15d and 16f and the board's `.dialog`, with the PO's decisions of
// 18/11/2026 and 19/11/2026 (D-OVERLAYCLOSE, D-OVERLAYBORDER, D-SMALLMEASURES, D-OVERLAYWIDTH,
// D-OVERLAYMOTION and D-OVERLAYMEASURES).
describe('Dialog', () => {
  it('is a modal alert dialog, named by its title and described by its body', () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');

    renderDialog(blocking());
    const dialog = dialogElement();

    expect(screen.getByRole('alertdialog', { name: TITLE, description: NOTE })).toBe(dialog);
    expect(dialog.tagName).toBe('DIALOG');
    expect(showModal).toHaveBeenCalledOnce();
    expect(screen.getByRole('heading', { level: 2, name: TITLE }).tabIndex).toBe(-1);
  });

  it('stays out of the page while it is closed', () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');

    renderDialog(blocking({ open: false }));

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(showModal).not.toHaveBeenCalled();
  });

  // 14c and 16f: the option that changes nothing first, neutral, and both at the height of 52.
  it('offers the option that changes nothing first, as a neutral button, and then the other', () => {
    renderDialog(blocking());
    const [cancel, confirm] = screen.getAllByRole('button');

    expect(cancel?.textContent).toBe('Cancelar');
    expect(cancel?.classList.contains(buttonStyles.neutral ?? '')).toBe(true);
    expect(cancel?.classList.contains(buttonStyles.detail ?? '')).toBe(true);
    expect(confirm?.textContent).toBe('Bloquear');
    expect(confirm?.classList.contains(buttonStyles.serious ?? '')).toBe(true);
  });

  // 16f: «Generar plan» moves forward, so it is the primary button.
  it('confirms with the primary button unless the confirmation is serious', () => {
    renderDialog(
      blocking({
        titleId: 'chef.plan.titulo',
        titleValues: {},
        confirmId: 'chef.plan.generar',
        confirmVariant: undefined,
      }),
    );
    const confirm = screen.getByRole('button', { name: 'Generar plan' });

    expect(confirm.classList.contains(buttonStyles.primary ?? '')).toBe(true);
    expect(confirm.classList.contains(buttonStyles.detail ?? '')).toBe(true);
  });

  it('fails with a coded error for a confirmation that it does not know', () => {
    const unknown = blocking({ confirmVariant: 'danger' as DialogProps['confirmVariant'] });

    expect(() => renderDialog(unknown)).toThrow(CodedError);
    expect(() => renderDialog(unknown)).toThrow(CODES.DIALOG_CONFIRM_VARIANT_UNKNOWN);
  });

  // G2 § 0.5: the focus starts on the option that changes nothing.
  it('gives the focus to the option that changes nothing when it opens', () => {
    renderDialog(blocking());

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancelar' }));
  });

  // G2 § 0.2 and § 0.5, E09: in the compact mode the dialog scrolls, so the focus starts on its
  // title, and the first Tab reaches the option that changes nothing.
  it('gives the focus to its title in the compact mode', () => {
    document.documentElement.dataset.textScale = 'compact';

    renderDialog(blocking());

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: TITLE }));
  });

  it('gives the focus to its title when its content does not fit and scrolls', () => {
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);

    renderDialog(blocking());

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: TITLE }));
  });

  // D-OVERLAYCLOSE: Escape does what the option that changes nothing does, and the page closes it.
  it('does what the option that changes nothing does on Escape, and leaves the closing to the page', () => {
    const props = blocking();
    renderDialog(props);
    const escape = new Event('cancel', { cancelable: true });

    fireEvent(dialogElement(), escape);

    expect(props.onCancel).toHaveBeenCalledOnce();
    expect(props.onConfirm).not.toHaveBeenCalled();
    expect(escape.defaultPrevented).toBe(true);
    expect((dialogElement() as HTMLDialogElement).open).toBe(true);
  });

  it('tells the page which option a person chose', () => {
    const props = blocking();
    renderDialog(props);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(props.onCancel).toHaveBeenCalledOnce();
    expect(props.onConfirm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Bloquear' }));
    expect(props.onConfirm).toHaveBeenCalledOnce();
  });

  // G2 § 0.2: the focus goes back to the control that opened it.
  it('closes when the page says so, and gives the focus back to what opened it', () => {
    const close = vi.spyOn(HTMLDialogElement.prototype, 'close');
    render(
      <AppIntlProvider>
        <Page />
      </AppIntlProvider>,
    );
    const opener = screen.getByRole('button', { name: 'Bloquear' });
    opener.focus();

    fireEvent.click(opener);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(close).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('closes when it leaves the page while open, and gives the focus back', () => {
    const close = vi.spyOn(HTMLDialogElement.prototype, 'close');
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const { unmount } = renderDialog(blocking());

    unmount();

    expect(close).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  // D-OVERLAYBORDER, D-SMALLMEASURES, D-OVERLAYMEASURES and D-OVERLAYWIDTH, and the board's `.dialog`.
  it('draws the dialog with the tokens of G1', () => {
    const dialog = declared('.dialog');
    const open = declared('.dialog[open]');

    expect(dialog?.getPropertyValue('background')).toBe('var(--cc-color-surface-raised)');
    expect(dialog?.getPropertyValue('border')).toBe(
      'var(--cc-overlay-border-width) solid var(--cc-color-overlay-border)',
    );
    expect(dialog?.getPropertyValue('border-radius')).toBe('var(--cc-radius-card)');
    expect(dialog?.getPropertyValue('padding')).toBe('var(--cc-space-stack-lg)');
    expect(oneLine(dialog?.getPropertyValue('width'))).toBe(
      'calc(100% - 2 * var(--cc-space-gutter))',
    );
    expect(dialog?.getPropertyValue('max-width')).toBe('var(--cc-overlay-max-width)');
    expect(oneLine(dialog?.getPropertyValue('max-height'))).toBe(
      'calc(100% - 2 * var(--cc-space-stack-md))',
    );
    expect(dialog?.getPropertyValue('overflow-y')).toBe('auto');
    expect(open?.getPropertyValue('gap')).toBe('var(--cc-space-stack-md)');
    expect(declared('.body')?.getPropertyValue('gap')).toBe('var(--cc-space-stack-md)');
    expect(declared('.actions')?.getPropertyValue('gap')).toBe('var(--cc-space-stack-sm)');
    expect(declared('.dialog::backdrop')?.getPropertyValue('background')).toBe(
      'var(--cc-color-scrim-modal)',
    );
  });

  it('writes its title in the h2 role of G1, with the focus ring of G1 when it takes the focus', () => {
    const title = declared('.title');

    expect(title?.getPropertyValue('font-family')).toBe('var(--cc-typography-h2-font-family)');
    expect(title?.getPropertyValue('font-size')).toBe('var(--cc-typography-h2-font-size)');
    expect(title?.getPropertyValue('font-weight')).toBe('var(--cc-typography-h2-font-weight)');
    expect(title?.getPropertyValue('line-height')).toBe('var(--cc-typography-h2-line-height)');
    expect(declared('.title:focus-visible')?.getPropertyValue('outline')).toBe(
      'var(--cc-focus-width) solid var(--cc-color-focus-ring)',
    );
  });

  // D-DIALOGSTACK (PO, 19/11/2026): side by side, as 14c and 16f, unless the dialog asks for them
  // stacked, as 15d.
  it('stacks its options when it is asked to, and only then', () => {
    const { unmount } = renderDialog(blocking());
    const sideBySide = screen.getByRole('button', { name: 'Cancelar' }).parentElement;

    expect(sideBySide?.classList.contains(styles.stacked ?? '')).toBe(false);
    unmount();
    renderDialog(blocking({ stacked: true }));
    const stacked = screen.getByRole('button', { name: 'Cancelar' }).parentElement;
    expect(stacked?.classList.contains(styles.actions ?? '')).toBe(true);
    expect(stacked?.classList.contains(styles.stacked ?? '')).toBe(true);
  });

  // D-DIALOGSTACK: stacked, at full and equal width, in the order and with the gap of 15d; also
  // always in the compact mode, so that a long label never breaks inside half a button.
  it('stacks its options at full width, with stacked and in the compact mode', () => {
    const rule = declared('.stacked, [data-text-scale="compact"] .actions');

    expect(rule?.getPropertyValue('flex-direction')).toBe('column');
    expect(declared('.actions')?.getPropertyValue('gap')).toBe('var(--cc-space-stack-sm)');
    // `flex: none`, as jsdom writes it: they do not share a row any more.
    expect(
      declared('.stacked > *, [data-text-scale="compact"] .actions > *')?.getPropertyValue('flex'),
    ).toBe('0 0 auto');
  });

  // G2 § 0.2: with `e` ≥ 1.5, the dialog takes the height there is, `space.stack-md` from each edge.
  it('takes all the height there is in the compact mode', () => {
    expect(
      oneLine(declared('[data-text-scale="compact"] .dialog')?.getPropertyValue('height')),
    ).toBe('calc(100% - 2 * var(--cc-space-stack-md))');
  });

  // D-OVERLAYMOTION: it fades and rises `distance.screen-enter`, in `base` and out in `fast`, with
  // the standard curve; the reduced-motion tokens make it a fade of 150 ms in and nothing out.
  it('fades in and rises in base, and fades out in fast, with the motion tokens', () => {
    const closed = declared('.dialog');
    const open = declared('.dialog[open]');
    const start = declared('.dialog[open]', STARTING_STYLE);

    expect(closed?.getPropertyValue('opacity')).toBe('0');
    expect(closed?.getPropertyValue('translate')).toBe('0 var(--cc-motion-distance-screen-enter)');
    expect(closed?.getPropertyValue('transition-duration')).toBe('var(--cc-motion-duration-fast)');
    expect(closed?.getPropertyValue('transition-timing-function')).toBe(
      'var(--cc-motion-easing-standard)',
    );
    expect(closed?.getPropertyValue('transition-behavior')).toBe('allow-discrete');
    expect(open?.getPropertyValue('opacity')).toBe('1');
    expect(open?.getPropertyValue('transition-duration')).toBe('var(--cc-motion-duration-base)');
    expect(start?.getPropertyValue('opacity')).toBe('0');
    expect(start?.getPropertyValue('translate')).toBe('0 var(--cc-motion-distance-screen-enter)');
  });
});
