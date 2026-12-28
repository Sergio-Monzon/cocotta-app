import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { CodedError } from '../../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { Button } from '../../../../../src/shared/ui/atoms/button/button';
import { ScreenFocus, ScreenTitle } from '../../../../../src/shared/ui/screen/screen-focus';
import {
  FormPage,
  FormPageGroup,
} from '../../../../../src/shared/ui/templates/form-page/form-page';
import styles from '../../../../../src/shared/ui/templates/form-page/form-page.module.css';
import { clearPageStyles, moduleCss, rulesOf, stylePage } from '../../page-styles';

const TITLE = 'Reportar receta';
const LEAD =
  'Cuéntanos qué pasa. Una persona del equipo lo revisará y te avisaremos de lo que decidamos.';

/** As a screen of the app has it: with the catalog, and inside `ScreenFocus`, as `app.tsx` does. */
function renderScreen(screenContent: ReactNode) {
  return render(
    <AppIntlProvider>
      <ScreenFocus>{screenContent}</ScreenFocus>
    </AppIntlProvider>,
  );
}

/** The report of a recipe (14b) as a page, with its intro as the lead when `lead` is true. */
function ReportPage({ lead = true, children }: { lead?: boolean; children: ReactNode }) {
  return (
    <FormPage
      titleId="moderacion.reportar"
      titleValues={{ tipo: 'receta' }}
      leadId={lead ? 'moderacion.reporte.intro' : undefined}
    >
      {children}
    </FormPage>
  );
}

/** Three groups, each with one button named after its place, so that their order shows. */
const THREE_GROUPS = ['First', 'Second', 'Third'].map((name) => (
  <FormPageGroup key={name}>
    <button type="button">{name}</button>
  </FormPageGroup>
));

function title() {
  return screen.getByRole('heading', { level: 1 });
}

/** Whether `later` comes after `earlier` in the page. */
function follows(earlier: Node, later: Node): boolean {
  return (earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

const rules = () => rulesOf(moduleCss('templates/form-page/form-page.module.css'));

function declared(selector: string) {
  return rules().find((rule) => rule.selector === selector)?.style;
}

/** A value with its spaces and line breaks collapsed. */
const oneLine = (value = '') => value.replaceAll(/\s+/g, ' ').trim();

// G2 § 15, «Página de formulario» and «Medidas de la página» (D-FORMLAYOUT and D-FORMPAGE): the
// template of every form page of M2. It lays out the screen and holds no data and no state.
describe('FormPage', () => {
  // jsdom has no `scrollTo`, which `ScreenTitle` calls after a change of screen.
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearPageStyles();
  });

  describe('its title', () => {
    it('is the one h1 of the screen, from the catalog', () => {
      renderScreen(<ReportPage>{THREE_GROUPS}</ReportPage>);

      expect(screen.getAllByRole('heading', { level: 1 }).map((h1) => h1.textContent)).toEqual([
        TITLE,
      ]);
      expect(screen.getAllByRole('heading')).toHaveLength(1);
    });

    // ADR-0012: after a change of screen, the focus goes to the title of the new one. So the title
    // of a form page is the `ScreenTitle` of its screen, not a heading of its own. The first screen
    // has a title too: the first title that the app shows is the first load, which moves nothing.
    it('takes the focus when its screen arrives after another one', () => {
      const location = memoryLocation({ path: '/' });
      render(
        <AppIntlProvider>
          <Router hook={location.hook}>
            <ScreenFocus>
              <Switch>
                <Route path="/">
                  <ScreenTitle>Home</ScreenTitle>
                  <button type="button">Before</button>
                </Route>
                <Route path="/report">
                  <ReportPage>{THREE_GROUPS}</ReportPage>
                </Route>
              </Switch>
            </ScreenFocus>
          </Router>
        </AppIntlProvider>,
      );
      screen.getByRole('button', { name: 'Before' }).focus();

      act(() => {
        location.navigate('/report');
      });

      expect(document.activeElement).toBe(title());
      expect(title().getAttribute('tabindex')).toBe('-1');
    });

    // A `select` of the catalog gives no text for a value that it does not know (`other {}`). The
    // screen would then have an `h1` with no name, and the focus would land on nothing to read.
    it('refuses a title that the catalog leaves empty, with its code', () => {
      const nameless = (
        <FormPage titleId="accesibilidad.tema.opcion" titleValues={{ o: 'no-such-theme' }}>
          {THREE_GROUPS}
        </FormPage>
      );

      expect(() => renderScreen(nameless)).toThrow(CodedError);
      expect(() => renderScreen(nameless)).toThrow(CODES.FORM_PAGE_TITLE_EMPTY);
    });
  });

  describe('its lead', () => {
    it('follows the title, as a paragraph, when the screen has one', () => {
      renderScreen(<ReportPage>{THREE_GROUPS}</ReportPage>);
      const lead = screen.getByText(LEAD);

      expect(lead.tagName).toBe('P');
      expect(follows(title(), lead)).toBe(true);
      expect(follows(lead, screen.getByRole('button', { name: 'First' }))).toBe(true);
    });

    it('is the one of the screen itself when its message has marks of its own', () => {
      renderScreen(
        <FormPage
          titleId="moderacion.reportar"
          titleValues={{ tipo: 'receta' }}
          lead={<strong>@marta</strong>}
        >
          {THREE_GROUPS}
        </FormPage>,
      );

      expect(screen.getByText('@marta').parentElement?.className).toBe(styles.lead);
    });

    it('is left out when the screen has none', () => {
      const { container } = renderScreen(<ReportPage lead={false}>{THREE_GROUPS}</ReportPage>);

      expect(screen.queryByText(LEAD)).toBeNull();
      expect(container.querySelector('p')).toBeNull();
    });
  });

  describe('its groups', () => {
    it('come after the title, side by side and in the order of the screen', () => {
      renderScreen(<ReportPage>{THREE_GROUPS}</ReportPage>);
      const buttons = screen.getAllByRole('button');
      const groups = buttons.map((button) => button.parentElement);

      expect(buttons.map((button) => button.textContent)).toEqual(['First', 'Second', 'Third']);
      expect(new Set(groups).size).toBe(3);
      expect(groups[0]?.nextElementSibling).toBe(groups[1]);
      expect(groups[1]?.nextElementSibling).toBe(groups[2]);
      expect(follows(title(), buttons[0] as Node)).toBe(true);
    });

    it('hold what a screen puts in each one, in its order', () => {
      renderScreen(
        <ReportPage>
          <FormPageGroup>
            <button type="button">Field</button>
            <button type="button">Another field</button>
          </FormPageGroup>
        </ReportPage>,
      );
      const [field, another] = screen.getAllByRole('button');

      expect(field?.parentElement).toBe(another?.parentElement);
      expect(field?.nextElementSibling).toBe(another);
    });
  });

  // D-FORMPAGE: the template is a layout. The screen owns the `<form>` and what sending it does,
  // as the container of its feature (ADR-0004); `app.tsx` already gives the page its `main`.
  describe('its semantics', () => {
    it('adds no landmark and no form of its own', () => {
      const { container } = renderScreen(<ReportPage>{THREE_GROUPS}</ReportPage>);

      expect(container.querySelector('form, main, section, header, footer, nav')).toBeNull();
      expect(screen.queryByRole('main')).toBeNull();
      expect(screen.queryByRole('form')).toBeNull();
      expect(screen.queryByRole('region')).toBeNull();
    });

    it('lets the screen wrap it in its form, which a submit button of a group sends', () => {
      const onSubmit = vi.fn((event: { preventDefault: () => void }) => {
        event.preventDefault();
      });
      const { container } = renderScreen(
        <form noValidate onSubmit={onSubmit}>
          <ReportPage>
            <FormPageGroup>
              <Button type="submit" variant="serious" labelId="moderacion.reporte.enviar" />
            </FormPageGroup>
          </ReportPage>
        </form>,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Enviar reporte' }));

      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(container.querySelectorAll('form')).toHaveLength(1);
    });
  });

  // G2 § 15, «Medidas de la página» (D-FORMLAYOUT). jsdom has no layout, so these read the rules and
  // the styles that they compute on the page; Chromium measures the boxes in
  // `e2e/stories/computed-styles.spec.ts`.
  describe('its measures', () => {
    it('keeps its column at most form.max-width, centered, with space.gutter on each side', () => {
      const page = declared('.page');

      expect(oneLine(page?.getPropertyValue('width'))).toBe(
        'calc(100% - 2 * var(--cc-space-gutter))',
      );
      expect(page?.getPropertyValue('max-width')).toBe('var(--cc-form-max-width)');
      expect(page?.getPropertyValue('margin-inline')).toBe('auto');
    });

    it('sets its groups space.stack-xl apart, and what is inside a group space.stack-lg', () => {
      expect(declared('.page')?.getPropertyValue('gap')).toBe('var(--cc-space-stack-xl)');
      expect(declared('.group')?.getPropertyValue('gap')).toBe('var(--cc-space-stack-lg)');
      expect(declared('.page')?.getPropertyValue('flex-direction')).toBe('column');
      expect(declared('.group')?.getPropertyValue('flex-direction')).toBe('column');
    });

    // As G2's board draws the screens: a field or a button takes the whole column (`.full`), and a
    // link keeps its own width, at the start (`.btn-t`, `align-self: flex-start`).
    it('lets a link of a group keep its own width, at the start', () => {
      expect(declared('.group > a')?.getPropertyValue('align-self')).toBe('flex-start');
    });

    // G2 § 15 does not say how far the lead is from the title: 17a's 14, which is `space.stack-md`
    // by D-SPACING14, until the PO says otherwise.
    it('writes the lead in body and text.secondary, space.stack-md under the title', () => {
      const lead = declared('.lead');

      expect(declared('.intro')?.getPropertyValue('gap')).toBe('var(--cc-space-stack-md)');
      expect(lead?.getPropertyValue('color')).toBe('var(--cc-color-text-secondary)');
      expect(lead?.getPropertyValue('font-family')).toBe('var(--cc-typography-body-font-family)');
      expect(lead?.getPropertyValue('font-size')).toBe('var(--cc-typography-body-font-size)');
      expect(lead?.getPropertyValue('font-weight')).toBe('var(--cc-typography-body-font-weight)');
      expect(lead?.getPropertyValue('line-height')).toBe('var(--cc-typography-body-line-height)');
      expect(lead?.getPropertyValue('letter-spacing')).toBe(
        'var(--cc-typography-body-letter-spacing)',
      );
      expect(lead?.getPropertyValue('margin')).toBe('0px');
    });

    // The rules above are only true if the template puts each class where it belongs.
    it('puts the column, the lead and the groups on the elements that they measure', () => {
      stylePage(moduleCss('templates/form-page/form-page.module.css'), styles, {
        'form.max-width': '30rem',
        'space.gutter': '16px',
        'space.stack-md': '12px',
        'space.stack-lg': '16px',
        'space.stack-xl': '24px',
      });
      renderScreen(<ReportPage>{THREE_GROUPS}</ReportPage>);
      const lead = screen.getByText(LEAD);
      const intro = lead.parentElement as HTMLElement;
      const column = intro.parentElement as HTMLElement;
      const group = screen.getByRole('button', { name: 'First' }).parentElement as HTMLElement;

      expect(intro).toBe(title().parentElement);
      expect(group.parentElement).toBe(column);
      // jsdom computes the 30 rem at its root size of 16 px.
      expect(getComputedStyle(column).maxWidth).toBe('480px');
      expect(getComputedStyle(column).rowGap).toBe('24px');
      expect(getComputedStyle(intro).rowGap).toBe('12px');
      expect(getComputedStyle(group).rowGap).toBe('16px');
    });
  });
});
