import { expect, test, type Page } from '@playwright/test';

import {
  accountOf,
  allowAliasChange,
  deleteAccountRow,
  signInWith,
  signUpVerified,
  uniqueId,
} from '../support/accounts';
import { WEB_URL } from '../support/environment';
import { answerReadmeOnboarding, readmeCredentials } from '../support/readme-account';

// Cambiar el alias (G2 § 15, c11), at `/settings/alias`, against the API and the Auth emulator of
// Compose, with accounts made for each test. A new account counts its 30 days from sign-up
// (D-ALIASFIRST), so each test moves them back with `allowAliasChange`. The account of the README
// gets the same screen, and the API refuses when it is saved (D-READMEALIASWEB); nothing here changes
// it. No service worker: these tests are about the screen and the session.
test.use({ serviceWorkers: 'block', timezoneId: 'Europe/Madrid' });

/** An alias that no other test of any run has, in the form that the cleanup of the tests accepts. */
const newAlias = () => `e2e_${uniqueId()}n`;

/** Signs in on c1, opens Ajustes with «Perfil», and then c11 with «Cambiar el alias». */
async function openChangeAlias(
  page: Page,
  credentials: { email: string; password: string },
): Promise<void> {
  await page.goto('/sign-in');
  await signInWith(page, credentials);
  await expect(page).not.toHaveURL(`${WEB_URL}/sign-in`);
  await page.getByRole('banner').getByRole('link', { name: 'Perfil' }).click();
  await page.getByRole('main').getByRole('link', { name: 'Cambiar el alias' }).click();
  await expect(page).toHaveURL(`${WEB_URL}/settings/alias`);
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
    'Cambiar el alias',
  );
}

const field = (page: Page) => page.getByRole('main').getByRole('textbox', { name: 'Alias' });
/** The alert that has a message: the page keeps the empty ones of its states, to announce them. */
const shownAlert = (page: Page) =>
  page.getByRole('main').getByRole('alert').filter({ hasText: 'Error:' });
const save = (page: Page) =>
  page.getByRole('main').getByRole('button', { name: 'Guardar el alias' });

test.describe('Cambiar el alias', () => {
  test('shows the notice with the alias of now, the field and the two buttons, with the focus on the title', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await allowAliasChange(account.alias);
    await openChangeAlias(page, account);

    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeFocused();
    await expect(
      page.getByRole('main').getByRole('status').filter({ hasText: 'Aviso:' }),
    ).toHaveText(
      `Aviso: tu alias de ahora, @${account.alias}, quedará retirado para siempre: nadie podrá usarlo, tampoco tú. Después tendrás que esperar 30 días para volver a cambiarlo.`,
    );
    await expect(field(page)).toHaveValue('');
    await expect(save(page)).toBeVisible();
    await expect(page.getByRole('main').getByRole('button', { name: 'Cancelar' })).toBeVisible();
    // G2 draws «Cancelar» for the way back, not «Volver» in the header.
    await expect(page.getByRole('banner').getByRole('link', { name: 'Volver' })).toHaveCount(0);
  });

  // The rules of the domain are checked before anything is sent, each with its own text.
  test('says why an alias is not valid, in its field, before sending anything', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await allowAliasChange(account.alias);
    await openChangeAlias(page, account);
    let sent = false;
    page.on('request', (made) => {
      if (made.method() === 'PATCH') sent = true;
    });

    await field(page).fill('ab');
    await save(page).click();

    await expect(shownAlert(page)).toHaveText('Error: el alias necesita al menos 3 caracteres.');
    await expect(field(page)).toBeFocused();
    expect(sent).toBe(false);
  });

  // D-ALIASCHANGE and G2 § 15: the new alias, c10 with «Hecho:», and the account has it.
  test('changes the alias, goes back to Ajustes with «Hecho:» and the new alias, and the account has it', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await allowAliasChange(account.alias);
    const alias = newAlias();
    await openChangeAlias(page, account);

    // D-ALIASLOWER: what is written in capitals is saved in lowercase.
    await field(page).fill(alias.toUpperCase());
    await expect(field(page)).toHaveValue(alias);
    await save(page).click();

    await expect(page).toHaveURL(`${WEB_URL}/settings`);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText('Ajustes');
    await expect(
      page.getByRole('main').getByRole('status').filter({ hasText: 'ahora tu alias es' }),
    ).toHaveText(`Hecho: ahora tu alias es @${alias}.`);
    await expect(page.getByRole('main').getByText(`@${alias}`, { exact: true })).toBeVisible();
    // D-ALIASFREQ: from now, 30 days without «Cambiar el alias».
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Cambiar el alias' }),
    ).toHaveCount(0);
    const me = await accountOf(request, account);
    expect(me.alias).toBe(alias);
    expect(me.aliasChange.allowed).toBe(false);
    // What c11 handed over is read once: a reload no longer says «Hecho:».
    await page.reload();
    await expect(page.getByRole('main').getByText(`@${alias}`, { exact: true })).toBeVisible();
    await expect(page.getByRole('main').getByText('ahora tu alias es')).toHaveCount(0);

    await deleteAccountRow(alias);
  });

  test('says that an alias that is someone else’s is not available, and keeps what was written', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    const other = await signUpVerified(request);
    await allowAliasChange(account.alias);
    await openChangeAlias(page, account);

    await field(page).fill(other.alias);
    await save(page).click();

    await expect(shownAlert(page)).toHaveText(
      'Error: ese alias no está disponible: está en uso, se usó antes o se parece demasiado a otro. Elige otro.',
    );
    await expect(field(page)).toHaveValue(other.alias);
    await expect(field(page)).toBeFocused();
    await expect(page).toHaveURL(`${WEB_URL}/settings/alias`);
    expect((await accountOf(request, account)).alias).toBe(account.alias);
  });

  // The same alias as now is not a change: the API answers with the account as it is.
  test('goes back to Ajustes with «Hecho:» when the alias is the one that it has already', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await allowAliasChange(account.alias);
    await openChangeAlias(page, account);

    await field(page).fill(account.alias);
    await save(page).click();

    await expect(page).toHaveURL(`${WEB_URL}/settings`);
    await expect(
      page.getByRole('main').getByRole('status').filter({ hasText: 'ahora tu alias es' }),
    ).toHaveText(`Hecho: ahora tu alias es @${account.alias}.`);
    expect((await accountOf(request, account)).aliasChange.allowed).toBe(true);
  });

  test('«Cancelar» goes back to Ajustes with nothing changed and no «Hecho:»', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await allowAliasChange(account.alias);
    await openChangeAlias(page, account);

    await field(page).fill(newAlias());
    await page.getByRole('main').getByRole('button', { name: 'Cancelar' }).click();

    await expect(page).toHaveURL(`${WEB_URL}/settings`);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText('Ajustes');
    await expect(
      page.getByRole('main').getByText(`@${account.alias}`, { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('main').getByText('ahora tu alias es')).toHaveCount(0);
    expect((await accountOf(request, account)).alias).toBe(account.alias);
  });

  // c11 opened from Ajustes goes back in the history, so that «Atrás» lands on the page before Ajustes
  // and never on Ajustes again.
  test('«Cancelar» goes back in the history: «Atrás» lands before Ajustes, not on it', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await allowAliasChange(account.alias);
    await openChangeAlias(page, account);

    await page.getByRole('main').getByRole('button', { name: 'Cancelar' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/settings`);
    await page.goBack();

    await expect(page).not.toHaveURL(`${WEB_URL}/settings`);
    await expect(page).not.toHaveURL(`${WEB_URL}/settings/alias`);
    await expect(page.getByRole('heading', { level: 1, name: 'Ajustes' })).toHaveCount(0);
  });

  test('a save goes back in the history too: Ajustes says «Hecho:», and «Atrás» lands before it', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await allowAliasChange(account.alias);
    const alias = newAlias();
    await openChangeAlias(page, account);

    await field(page).fill(alias);
    await save(page).click();
    await expect(page).toHaveURL(`${WEB_URL}/settings`);
    await expect(
      page.getByRole('main').getByRole('status').filter({ hasText: 'ahora tu alias es' }),
    ).toHaveText(`Hecho: ahora tu alias es @${alias}.`);
    await page.goBack();

    await expect(page).not.toHaveURL(`${WEB_URL}/settings`);
    await expect(page).not.toHaveURL(`${WEB_URL}/settings/alias`);
    await expect(page.getByRole('heading', { level: 1, name: 'Ajustes' })).toHaveCount(0);

    await deleteAccountRow(alias);
  });

  // D-READMEALIAS and D-READMEALIASWEB: c11 opens as in any account, and the API refuses the change.
  test('tells the account of the README that its alias cannot change', async ({
    page,
    request,
  }) => {
    await answerReadmeOnboarding();
    await allowAliasChange('demo');
    const credentials = await readmeCredentials();
    await openChangeAlias(page, credentials);

    await field(page).fill(newAlias());
    await save(page).click();

    await expect(shownAlert(page)).toHaveText(
      'Error: el alias de la cuenta de prueba no se puede cambiar.',
    );
    await expect(page).toHaveURL(`${WEB_URL}/settings/alias`);
    expect((await accountOf(request, credentials)).alias).toBe('demo');
  });
});
