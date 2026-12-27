import { describe, expect, it } from 'vitest';

import type { AccountSettings } from '../../../src/accounts/application/ports/account-settings-store.js';
import { GetMyAccount } from '../../../src/accounts/application/use-cases/get-my-account.js';
import { SetMyPhoto } from '../../../src/accounts/application/use-cases/set-my-photo.js';
import { UpdateMyAccount } from '../../../src/accounts/application/use-cases/update-my-account.js';
import type { SignedInAccount } from '../../../src/shared/auth/signed-in-account.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import {
  fakeAccountPhotos,
  fakeAccountSettingsStore,
  settingsOf,
} from '../../support/account-settings-fakes.js';
import { fixedClock } from '../../support/sign-up-fakes.js';

const ANA = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
const BEA = '0b9d2c4e-1f3a-4d5b-8c6e-7a9f0e1d2c3b';
const ANA_SESSION: SignedInAccount = {
  id: ANA,
  emailVerified: true,
  signedInAt: new Date('2026-12-26T08:00:00Z'),
};
const NOTHING = (async function* () {})();

function start(ana: Partial<AccountSettings> = {}) {
  const tables = fakeAccountSettingsStore({
    [ANA]: settingsOf('ana_cocina', ana),
    [BEA]: settingsOf('bea_horno'),
  });
  const photos = fakeAccountPhotos(tables.steps);
  const clock = fixedClock(new Date('2026-12-26T10:00:00Z'));
  return {
    tables,
    photos,
    me: new GetMyAccount(tables.store, clock, photos),
    update: new UpdateMyAccount(tables.store, clock, photos),
    setPhoto: new SetMyPhoto(tables.store, clock, photos),
  };
}

// The image of a person: their initial, one of our drawings or a photo of their own (D-AVATAR).
describe('the image of a person', () => {
  it('changes for a drawing, and back to the initial', async () => {
    const { tables, update } = start();
    const drawing = { kind: 'drawing', drawing: 'tomato' } as const;

    await expect(update.execute(ANA_SESSION, { avatar: drawing })).resolves.toMatchObject({
      alias: 'ana_cocina',
      avatar: drawing,
    });
    expect(tables.account(ANA)?.avatar).toEqual(drawing);
    expect(tables.account(BEA)?.avatar).toEqual({ kind: 'initial' });

    const initial = await update.execute(ANA_SESSION, { avatar: { kind: 'initial' } });
    expect(initial.avatar).toEqual({ kind: 'initial' });
  });

  it('stays as it was when something else changes', async () => {
    const { update } = start({ avatar: { kind: 'photo', photoKey: 'old' } });

    const account = await update.execute(ANA_SESSION, { onboardingAnswer: 'gusto' });

    expect(account.avatar).toEqual({ kind: 'photo', photo: 'https://storage.example/old?signed' });
  });

  // The storage cannot roll back, so the file goes only when nobody can go back to it.
  it('deletes the file of the photo that it replaces, after the commit', async () => {
    const { tables, update } = start({ avatar: { kind: 'photo', photoKey: 'old' } });

    await update.execute(ANA_SESSION, { avatar: { kind: 'initial' } });

    expect(tables.steps).toEqual(['begin', 'lock', 'update', 'commit', 'replaced file']);
  });

  it('is a photo of their own, which only a link shows', async () => {
    const { tables, setPhoto, me } = start({ avatar: { kind: 'drawing', drawing: 'onion' } });
    const photo = { kind: 'photo', photo: 'https://storage.example/a-key?signed' };

    expect((await setPhoto.execute(ANA_SESSION, NOTHING)).avatar).toEqual(photo);

    expect(tables.account(ANA)?.avatar).toEqual({ kind: 'photo', photoKey: 'a-key' });
    expect((await me.execute(ANA_SESSION)).avatar).toEqual(photo);
  });

  // Deleted in another tab while the photo arrived. The files go too, which `receive` sees to.
  it('answers that the account is gone when it was deleted while its photo arrived', async () => {
    const { tables, setPhoto, photos } = start();
    const kept: unknown[] = [];
    const receive = photos.receive;
    photos.receive = async (accountId, upload, keep) => {
      await tables.store.inTransaction((transaction) => transaction.delete(ANA));
      const result = await receive(accountId, upload, keep);
      kept.push(result);
      return result;
    };

    await expect(setPhoto.execute(ANA_SESSION, NOTHING)).rejects.toThrow(
      new CodedError(CODES.ACCOUNT_NOT_FOUND),
    );
    expect(kept).toEqual([undefined]);
  });
});
