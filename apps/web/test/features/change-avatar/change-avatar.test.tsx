import type { Avatar } from '@cocotta/contracts';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { Route, Switch } from 'wouter';

import {
  AVATAR_PATHS,
  clearSavedAvatar,
  peekSavedAvatar,
  photoEntryState,
} from '../../../src/features/change-avatar/avatar-state';
import { ChangeAvatarContainer } from '../../../src/features/change-avatar/change-avatar-container';
import { CardBack } from '../../../src/features/recipes/card-back';
import { FROM_CARD_STATE } from '../../../src/features/recipes/recipe-routes';
import { createApiClient } from '../../../src/shared/api/client';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';

const PHOTO: Avatar = { kind: 'photo', photo: 'https://p.example/mine' };
const TOMATO: Avatar = { kind: 'drawing', drawing: 'tomato' };

const accountWith = (avatar: Avatar) => ({
  alias: 'marta_cocina',
  emailVerified: true,
  timeZone: 'Europe/Madrid',
  pendingTimeZone: null,
  onboardingAnswer: 'diario',
  aliasChange: { allowed: true, firstAllowedOn: '2026-12-01' },
  accessibility: null,
  avatar,
});

type Answer = (request: Request) => Promise<Response>;
const refusal = (statusCode: number, code: string, headers?: Record<string, string>) =>
  Promise.resolve(Response.json({ statusCode, code }, { status: statusCode, headers }));

/** The screen in the history of a real browser, one step after «Perfil» unless it was opened alone. */
async function open(
  avatar: Avatar,
  change: Answer = () => Promise.resolve(Response.json(accountWith(TOMATO))),
  { fromSettings = true, path = '/settings/image' } = {},
) {
  const fetch = vi.fn<Answer>((request) =>
    request.method === 'GET'
      ? Promise.resolve(Response.json(accountWith(avatar)))
      : change(request),
  );
  vi.stubGlobal('fetch', fetch);
  window.history.pushState(null, '', '/settings');
  const state = fromSettings ? FROM_CARD_STATE : null;
  window.history.pushState(state, '', '/settings/image');
  if (path !== '/settings/image') window.history.pushState(photoEntryState(state), '', path);
  const before = window.history.length;
  const client = createApiClient('http://api.test');
  const page = render(
    <AppIntlProvider>
      <ScreenFocus>
        <Route path={AVATAR_PATHS}>
          <CardBack fallback="/settings" />
        </Route>
        <Switch>
          <Route path={AVATAR_PATHS}>
            {({ step }) => <ChangeAvatarContainer client={client} step={step} />}
          </Route>
          <Route path="/settings">
            <h1>Perfil</h1>
          </Route>
        </Switch>
      </ScreenFocus>
    </AppIntlProvider>,
  );
  await screen.findByRole('radio', { name: 'Tu inicial' });
  const sent = () =>
    fetch.mock.calls.map(([request]) => request).filter(({ method }) => method !== 'GET');
  return { ...page, sent, added: () => window.history.length - before };
}

const radio = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => {
  fireEvent.click(button(name));
};
const inactive = (name: string) => button(name).getAttribute('aria-disabled') === 'true';
const goesTo = (path: string) =>
  waitFor(() => {
    expect(window.location.pathname).toBe(path);
  });
const alert = () =>
  screen
    .getAllByRole('alert')
    .map(({ textContent }) => textContent)
    .join('');

const picture = (name = 'me.jpg', type = 'image/jpeg', size?: number) => {
  const file = new File(['a photo'], name, { type });
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size });
  return file;
};
/** What the person picks in the window of the browser. */
function pick(file: File) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [file] } });
}
async function withPhoto(file = picture()) {
  pick(file);
  await screen.findByRole('heading', { level: 1, name: 'Tu foto' });
}
const preview = () => document.querySelector('main img, img[src^="blob:"]');

describe('Tu imagen', () => {
  let revoked: MockInstance<typeof URL.revokeObjectURL>;

  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
    let count = 0;
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:photo-${String(++count)}`);
    revoked = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  });

  afterEach(() => {
    clearSavedAvatar();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('choosing one (a2)', () => {
    it('offers the initial and the eight drawings, with the one that it has checked', async () => {
      await open(TOMATO);

      expect(screen.getByRole('heading', { level: 1, name: 'Tu imagen' })).toBeDefined();
      expect(screen.getByRole('group', { name: 'Elige una' })).toBeDefined();
      expect(
        screen.getAllByRole('radio').map((one) => one.closest('label')?.textContent.trim()),
      ).toEqual([
        'MTu inicial',
        ...['Tomate', 'Limón', 'Aguacate', 'Brócoli', 'Cebolla', 'Zanahoria', 'Calabaza', 'Gorro'],
      ]);
      expect(radio('Tomate').checked).toBe(true);
      expect(button('Elegir una foto')).toBeDefined();
      expect(screen.getByText('De hasta 10 MB.')).toBeDefined();
    });

    it('sends nothing until «Guardar», then goes back to «Perfil», which will say so', async () => {
      const { sent, added } = await open({ kind: 'initial' });

      fireEvent.click(radio('Limón'));
      expect(sent()).toEqual([]);
      press('Guardar');
      press('Guardar');

      await goesTo('/settings');
      expect(sent()).toHaveLength(1);
      expect(sent()[0]?.method).toBe('PATCH');
      expect(await sent()[0]?.json()).toEqual({ avatar: { kind: 'drawing', drawing: 'lemon' } });
      expect(peekSavedAvatar()).toBe(true);
      // One back in the history, and not a new entry.
      expect(added()).toBe(0);
    });

    it('goes back to the initial', async () => {
      const { sent } = await open(TOMATO);

      fireEvent.click(radio('Tu inicial'));
      press('Guardar');

      await goesTo('/settings');
      expect(await sent()[0]?.json()).toEqual({ avatar: { kind: 'initial' } });
    });

    it('goes back with nothing sent and nothing to say when nothing changed', async () => {
      const { sent } = await open(TOMATO);

      fireEvent.click(radio('Limón'));
      fireEvent.click(radio('Tomate'));
      press('Guardar');

      await goesTo('/settings');
      expect(sent()).toEqual([]);
      expect(peekSavedAvatar()).toBe(false);
    });

    it('goes to «Perfil» in its place when nothing of the app opened it', async () => {
      const { added } = await open(TOMATO, undefined, { fromSettings: false });

      fireEvent.click(radio('Limón'));
      press('Guardar');

      await goesTo('/settings');
      expect(added()).toBe(0);
    });

    it.each([
      ['with no connection', () => Promise.reject(new TypeError('offline'))],
      ['when the API fails', () => refusal(500, 'INTERNAL_ERROR')],
    ])('says that it could not be saved %s, and can try again', async (_, change) => {
      const { sent } = await open({ kind: 'initial' }, change);

      fireEvent.click(radio('Limón'));
      press('Guardar');

      await waitFor(() => {
        expect(alert()).toBe(
          'Error: no hemos podido guardar tu imagen. Comprueba la conexión y vuelve a intentarlo.',
        );
      });
      expect(radio('Limón').checked).toBe(true);
      expect(inactive('Guardar')).toBe(false);
      press('Guardar');
      expect(alert()).toBe('');
      await waitFor(() => {
        expect(sent()).toHaveLength(2);
      });
    });

    it('says why the account could not be read, and offers nothing', async () => {
      vi.stubGlobal('fetch', () => refusal(500, 'INTERNAL_ERROR'));
      window.history.pushState(null, '', '/settings/image');
      render(
        <AppIntlProvider>
          <ScreenFocus>
            <ChangeAvatarContainer client={createApiClient('http://api.test')} step={undefined} />
          </ScreenFocus>
        </AppIntlProvider>,
      );

      await waitFor(() => {
        expect(alert()).toContain('algo ha fallado por nuestra parte');
      });
      expect(screen.getByRole('heading', { level: 1, name: 'Tu imagen' })).toBeDefined();
      expect(screen.queryByRole('radio')).toBeNull();
      expect(screen.queryByRole('button')).toBeNull();
    });
  });

  describe('with a photo already (a2b)', () => {
    const WARNING = 'Si guardas otra imagen, borraremos esta foto.';

    it('puts it first and checked, and warns before another one takes its place', async () => {
      await open(PHOTO);

      expect(screen.getAllByRole('radio')[0]).toBe(radio('Tu foto'));
      expect(radio('Tu foto').checked).toBe(true);
      expect(button('Elegir otra foto')).toBeDefined();
      expect(screen.queryByText(WARNING)).toBeNull();

      fireEvent.click(radio('Tomate'));
      expect(screen.getByText(WARNING).closest('[role="status"]')).not.toBeNull();

      fireEvent.click(radio('Tu foto'));
      expect(screen.queryByText(WARNING)).toBeNull();
    });

    it('sends nothing when the photo stays', async () => {
      const { sent } = await open(PHOTO);

      press('Guardar');

      await goesTo('/settings');
      expect(sent()).toEqual([]);
    });
  });

  describe('with a photo of their own (a4)', () => {
    it('shows it before it is sent, with who will see it, and the focus on the title', async () => {
      const { sent } = await open({ kind: 'initial' });

      await withPhoto();

      expect(window.location.pathname).toBe('/settings/image/photo');
      expect(document.activeElement?.textContent).toBe('Tu foto');
      expect(preview()?.getAttribute('src')).toBe('blob:photo-1');
      expect(screen.getByText('La verá cualquiera, aunque no tenga cuenta.')).toBeDefined();
      expect(sent()).toEqual([]);
    });

    it('sends the file as it is, once, and goes back to «Perfil», two steps', async () => {
      let answer: (response: Response) => void = () => undefined;
      const { sent, added } = await open(
        { kind: 'initial' },
        () => new Promise((resolve) => (answer = resolve)),
      );
      await withPhoto();

      press('Guardar');
      press('Guardar');

      expect(await screen.findByText('subiendo tu foto…', { exact: false })).toBeDefined();
      expect(inactive('Guardar')).toBe(true);
      expect(inactive('Elegir otra foto')).toBe(true);
      expect(sent()).toHaveLength(1);
      const request = sent()[0] as Request;
      expect([request.method, new URL(request.url).pathname]).toEqual(['PUT', '/me/photo']);
      expect(request.headers.get('content-type')).toBe('application/octet-stream');
      expect(await request.text()).toBe('a photo');

      answer(Response.json(accountWith(PHOTO)));
      await goesTo('/settings');
      expect(peekSavedAvatar()).toBe(true);
      // The entry of the photo is ahead, for «Adelante», and «Perfil» is not there twice.
      expect(added()).toBe(1);
    });

    it('goes back with «Volver» to the options, with the one that was checked', async () => {
      await open({ kind: 'initial' });
      fireEvent.click(radio('Limón'));
      await withPhoto();

      press('Volver');

      await screen.findByRole('heading', { level: 1, name: 'Tu imagen' });
      expect(radio('Limón').checked).toBe(true);
      expect(revoked).toHaveBeenCalledWith('blob:photo-1');
    });

    it('does not bring back with «Adelante» one that was left', async () => {
      await open({ kind: 'initial' });
      await withPhoto();
      press('Volver');
      await screen.findByRole('heading', { level: 1, name: 'Tu imagen' });
      const seen: string[] = [];
      window.addEventListener('popstate', () => seen.push(window.location.pathname));

      window.history.forward();

      await waitFor(() => {
        expect(seen).toEqual(['/settings/image/photo', '/settings/image']);
      });
      expect(await screen.findByRole('heading', { level: 1, name: 'Tu imagen' })).toBeDefined();
    });

    it('sends the image of before after one that was stopped, which may have been saved', async () => {
      const { sent } = await open({ kind: 'initial' }, () => new Promise(() => undefined));
      await withPhoto();
      press('Guardar');
      await waitFor(() => {
        expect(sent()).toHaveLength(1);
      });
      press('Volver');
      await screen.findByRole('heading', { level: 1, name: 'Tu imagen' });

      press('Guardar');

      await waitFor(() => {
        expect(sent()).toHaveLength(2);
      });
    });

    it('sends the image of before after one whose answer was lost', async () => {
      const { sent } = await open({ kind: 'initial' }, () => Promise.reject(new TypeError('lost')));
      fireEvent.click(radio('Limón'));
      press('Guardar');
      await waitFor(() => {
        expect(alert()).toContain('no hemos podido guardar tu imagen');
      });
      fireEvent.click(radio('Tu inicial'));

      press('Guardar');

      await waitFor(() => {
        expect(sent()).toHaveLength(2);
      });
    });

    it('sends it once with two presses at the same time', async () => {
      const { sent } = await open({ kind: 'initial' }, () => new Promise(() => undefined));
      await withPhoto();

      act(() => {
        button('Guardar').click();
        button('Guardar').click();
      });

      expect(sent()).toHaveLength(1);
    });

    it('stops sending it with «Volver», and keeps the image of before (a4b)', async () => {
      const { sent } = await open({ kind: 'initial' }, () => new Promise(() => undefined));
      await withPhoto();
      press('Guardar');
      await waitFor(() => {
        expect(sent()).toHaveLength(1);
      });

      press('Volver');

      await screen.findByRole('heading', { level: 1, name: 'Tu imagen' });
      expect(sent()[0]?.signal.aborted).toBe(true);
      expect(alert()).toBe('');
      expect(peekSavedAvatar()).toBe(false);
      expect(inactive('Guardar')).toBe(false);
      // And another one can be sent.
      await withPhoto();
      expect(inactive('Guardar')).toBe(false);
    });

    it.each([
      [
        'no connection',
        () => Promise.reject(new TypeError('offline')),
        'no hemos podido guardar tu foto. Comprueba la conexión y vuelve a intentarlo.',
      ],
      [
        'a photo that the API cannot open',
        () => refusal(422, 'PHOTO_UNREADABLE'),
        'no hemos podido abrir esa foto. Prueba con otra.',
      ],
      [
        'the photos of the day used up',
        () => refusal(429, 'PHOTOS_DAILY_FULL'),
        'ya has subido 100 fotos en las últimas 24 horas.',
      ],
    ])('says why with %s, and the photo stays (a4c)', async (_, change, text) => {
      const { sent } = await open({ kind: 'initial' }, change);
      await withPhoto();

      press('Guardar');

      await waitFor(() => {
        expect(alert()).toContain(text);
      });
      expect(preview()?.getAttribute('src')).toBe('blob:photo-1');
      press('Guardar');
      await waitFor(() => {
        expect(sent()).toHaveLength(2);
      });
    });

    it('changes it for another one, and keeps the one before if the new one is no good', async () => {
      const { added } = await open({ kind: 'initial' });
      await withPhoto();

      pick(picture('other.png', 'image/png'));
      expect(preview()?.getAttribute('src')).toBe('blob:photo-2');

      pick(picture('big.jpg', 'image/jpeg', 10 * 1024 * 1024 + 1));
      expect(alert()).toBe('Error: esa foto pesa más de 10 MB. Elige otra más ligera.');
      expect(preview()?.getAttribute('src')).toBe('blob:photo-2');

      pick(picture('broken.jpg'));
      expect(alert()).toBe('');
      fireEvent.error(preview() as Element);
      expect(alert()).toBe('Error: no hemos podido abrir esa foto. Prueba con otra.');
      expect(preview()?.getAttribute('src')).toBe('blob:photo-2');
      expect(added()).toBe(1);
    });

    it('goes back to the options when the page is loaded again, with no photo', async () => {
      const { sent } = await open({ kind: 'initial' }, undefined, {
        path: '/settings/image/photo',
      });

      expect(window.location.pathname).toBe('/settings/image');
      // Its own entry, from where «Perfil» is one back.
      fireEvent.click(radio('Limón'));
      press('Guardar');
      await goesTo('/settings');
      expect(sent()).toHaveLength(1);
    });

    it('goes to the options in its place when its address is opened alone', async () => {
      window.history.pushState(null, '', '/settings/image/photo');
      const before = window.history.length;
      vi.stubGlobal('fetch', () => Promise.resolve(Response.json(accountWith(TOMATO))));
      render(
        <AppIntlProvider>
          <ScreenFocus>
            <Route path={AVATAR_PATHS}>
              {({ step }) => (
                <ChangeAvatarContainer client={createApiClient('http://api.test')} step={step} />
              )}
            </Route>
          </ScreenFocus>
        </AppIntlProvider>,
      );

      await screen.findByRole('radio', { name: 'Tomate' });
      expect(window.location.pathname).toBe('/settings/image');
      expect(window.history.length).toBe(before);
    });

    it('goes to «Perfil» in its place when «Tu imagen» was opened alone', async () => {
      await open({ kind: 'initial' }, () => Promise.resolve(Response.json(accountWith(PHOTO))), {
        fromSettings: false,
      });
      await withPhoto();

      press('Guardar');

      await goesTo('/settings');
      expect(peekSavedAvatar()).toBe(true);
    });
  });

  describe('with a photo that is no good (a5)', () => {
    it.each([
      [
        'too heavy',
        picture('big.jpg', 'image/jpeg', 10 * 1024 * 1024 + 1),
        'esa foto pesa más de 10 MB. Elige otra más ligera.',
      ],
      [
        'of another format',
        picture('a.gif', 'image/gif'),
        'ese archivo no vale. Elige una foto en JPEG, PNG o WebP.',
      ],
    ])('says so for one %s, and what was checked stays', async (_, file, text) => {
      await open(TOMATO);

      pick(file);

      expect(alert()).toBe(`Error: ${text}`);
      expect(window.location.pathname).toBe('/settings/image');
      expect(radio('Tomate').checked).toBe(true);
      const described = button('Elegir una foto').getAttribute('aria-describedby') ?? '';
      expect(described.split(' ').map((id) => document.getElementById(id)?.textContent)).toEqual([
        `Error: ${text}`,
        'De hasta 10 MB.',
      ]);
    });

    it('comes back to say it when the first one cannot be opened', async () => {
      await open(TOMATO);
      await withPhoto();

      act(() => {
        fireEvent.error(preview() as Element);
      });

      await screen.findByRole('heading', { level: 1, name: 'Tu imagen' });
      expect(alert()).toBe('Error: no hemos podido abrir esa foto. Prueba con otra.');
      expect(radio('Tomate').checked).toBe(true);
    });
  });
});
