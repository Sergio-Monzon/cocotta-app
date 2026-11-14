import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { render, screen } from '@testing-library/react';
import { AlertTriangle, TriangleAlert } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { CodedError } from '../../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { Icon, type IconName } from '../../../../../src/shared/ui/atoms/icon/icon';
import { LUCIDE_ICONS } from '../../../../../src/shared/ui/atoms/icon/lucide-icons';
import { OWN_ICONS } from '../../../../../src/shared/ui/atoms/icon/own-icons';

/** The copies of G1's own icons, byte for byte as E4 drew them (D-ICON). */
const OWN_FOLDER = join(import.meta.dirname, '../../../../../src/shared/ui/atoms/icon/own');

/** What the root of every icon must say: G1's grid, its stroke, and the color of the text. */
const ROOT_DRAWING = [
  'viewBox',
  'fill',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
];

function renderIcon(icon: React.ReactElement) {
  return render(<AppIntlProvider>{icon}</AppIntlProvider>).container;
}

/**
 * An element as a plain tree, to compare a drawing with its source. The ids of a mask, and the
 * references to them, become their order of appearance, because each copy on a page needs its own.
 */
function shape(element: Element, ids = new Map<string, string>()): unknown {
  const named = (value: string) => {
    if (!ids.has(value)) ids.set(value, `id-${String(ids.size)}`);
    return ids.get(value);
  };
  const attributes = Object.fromEntries(
    [...element.attributes].map(({ name, value }) => {
      if (name === 'id') return [name, named(value)];
      const reference = /^url\(#(.+)\)$/.exec(value)?.[1];
      return [name, reference === undefined ? value : `url(#${String(named(reference))})`];
    }),
  );
  return {
    tag: element.tagName,
    attributes,
    children: [...element.children].map((child) => shape(child, ids)),
  };
}

function rootDrawing(svg: Element) {
  return Object.fromEntries(ROOT_DRAWING.map((name) => [name, svg.getAttribute(name)]));
}

describe('Icon', () => {
  const files = readdirSync(OWN_FOLDER).filter((file) => file.endsWith('.svg'));

  it('has the 19 own icons of G1, each with a copy of its source', () => {
    const names = files.map((file) => file.replace(/^A_icono_/, '').replace(/\.svg$/, ''));

    expect(files).toHaveLength(19);
    expect(Object.keys(OWN_ICONS).sort()).toEqual(names.sort());
  });

  it.each(files)(
    'draws %s exactly as its source, at the stroke of G1 and in the color of the text',
    (file) => {
      const source = new DOMParser().parseFromString(
        readFileSync(join(OWN_FOLDER, file), 'utf8'),
        'image/svg+xml',
      ).documentElement;
      const name = file.replace(/^A_icono_/, '').replace(/\.svg$/, '') as IconName;

      const drawn = renderIcon(<Icon name={name} />).querySelector('svg');

      expect(drawn).not.toBeNull();
      if (drawn === null) return;
      expect(rootDrawing(drawn)).toEqual(rootDrawing(source));
      expect(rootDrawing(drawn)).toMatchObject({ stroke: 'currentColor', 'stroke-width': '1.75' });
      expect([...drawn.children].map((child) => shape(child))).toEqual(
        [...source.children].map((child) => shape(child)),
      );
    },
  );

  it('draws the Lucide icons that it knows, at the same stroke and in the color of the text', () => {
    const names = Object.keys(LUCIDE_ICONS) as IconName[];

    expect(names).not.toHaveLength(0);
    for (const name of names) {
      const drawn = renderIcon(<Icon name={name} />).querySelector('svg');

      expect(drawn?.getAttribute('stroke'), name).toBe('currentColor');
      expect(drawn?.getAttribute('stroke-width'), name).toBe('1.75');
    }
  });

  it('never gives two icons the same name, so that a name always means one drawing', () => {
    const own = new Set(Object.keys(OWN_ICONS));

    expect(Object.keys(LUCIDE_ICONS).filter((name) => own.has(name))).toEqual([]);
  });

  it('draws the warning triangle from TriangleAlert, which is still the warning triangle', () => {
    expect(LUCIDE_ICONS['triangle-alert']).toBe(TriangleAlert);
    expect(TriangleAlert).toBe(AlertTriangle);

    expect(renderIcon(<Icon name="triangle-alert" />).querySelector('svg')).not.toBeNull();
  });

  it('is hidden from assistive technology when it has no label, because the text beside it speaks', () => {
    const svg = renderIcon(<Icon name="tiempo" />).querySelector('svg');

    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('hides a Lucide icon in the same way', () => {
    const svg = renderIcon(<Icon name="info" />).querySelector('svg');

    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('takes its accessible name from the catalog when it stands alone', () => {
    renderIcon(<Icon name="atras" labelId="cocinar.atras" />);

    expect(screen.getByRole('img', { name: 'Atrás' }).getAttribute('aria-hidden')).toBeNull();
  });

  // A name can arrive untyped, from a story control or from data. It must fail with a code that
  // says what went wrong, not with React's «Element type is invalid».
  it('fails with a coded error for a name that it does not know', () => {
    const unknown = 'no-such-icon' as IconName;

    expect(() => renderIcon(<Icon name={unknown} />)).toThrow(CodedError);
    expect(() => renderIcon(<Icon name={unknown} />)).toThrow(CODES.ICON_NAME_UNKNOWN);
  });

  it('gives each copy of the verified mark its own mask, so that two on a page do not share one', () => {
    const container = renderIcon(
      <>
        <Icon name="confianza-verificado" />
        <Icon name="confianza-verificado" />
      </>,
    );

    const masks = [...container.querySelectorAll('mask')].map((mask) => mask.id);
    const used = [...container.querySelectorAll('[mask]')].map((shape) =>
      shape.getAttribute('mask'),
    );

    expect(new Set(masks).size).toBe(2);
    expect(used).toEqual(masks.map((id) => `url(#${id})`));
  });
});
