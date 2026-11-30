import { Logger, Module } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { deleteApp, getApps } from 'firebase-admin/app';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FirebaseIdentityProvider } from '../../../../src/accounts/adapters/identity/firebase-identity-provider.js';
import { IdentityModule } from '../../../../src/accounts/adapters/identity/identity.module.js';
import {
  IDENTITY_PROVIDER,
  type IdentityProvider,
} from '../../../../src/accounts/application/ports/identity-provider.js';

// Creating the Firebase app and its Auth service connects to nothing, and `beforeEach` replaces the
// check of the connection, so these tests need neither the network nor the emulator. The integration
// tests talk to the emulator (`test/integration/`).
const SETTINGS = { projectId: 'demo-cocotta' };

const SHARED = Symbol('SHARED');

/** A module that needs the port and does not import `IdentityModule`, as the guard and T7 will. */
@Module({
  providers: [
    {
      provide: SHARED,
      useFactory: (identity: IdentityProvider) => identity,
      inject: [IDENTITY_PROVIDER],
    },
  ],
  exports: [SHARED],
})
class FeatureModule {}

describe('IdentityModule', () => {
  let moduleRef: TestingModule | undefined;

  beforeEach(() => {
    vi.spyOn(FirebaseIdentityProvider.prototype, 'checkConnection').mockResolvedValue();
  });

  async function start(): Promise<TestingModule> {
    moduleRef = await Test.createTestingModule({
      imports: [IdentityModule.forRoot(SETTINGS), FeatureModule],
    }).compile();
    await moduleRef.init();
    return moduleRef;
  }

  afterEach(async () => {
    vi.restoreAllMocks();
    await moduleRef?.close();
    moduleRef = undefined;
  });

  it('gives every module the same identity provider, backed by Firebase', async () => {
    const started = await start();

    const identity = started.get<IdentityProvider>(IDENTITY_PROVIDER);

    expect(identity).toBeInstanceOf(FirebaseIdentityProvider);
    expect(started.get(SHARED)).toBe(identity);
  });

  // A Firebase app keeps its own clients and timers: like the pool, it is closed with the API, and a
  // second one in the same process would be refused by the SDK for its name.
  it('opens one Firebase app of its own, not the default one, and deletes it on shutdown', async () => {
    const started = await start();

    const apps = getApps();
    expect(apps).toHaveLength(1);
    expect(apps[0]?.name).not.toBe('[DEFAULT]');
    expect(apps[0]?.options.projectId).toBe(SETTINGS.projectId);

    await started.close();
    moduleRef = undefined;

    expect(getApps()).toEqual([]);
  });

  // R4-SHUTDOWNGUARD, from the review of T5: a failure here must not stop the shutdown, or the pool
  // would stay open and the process would only end when Cloud Run or Docker kills it.
  it('goes on shutting down if deleting its Firebase app fails, and says so in the log', async () => {
    const started = await start();
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    // Deleted already, so deleting it again on shutdown fails, as the SDK does with `app/app-deleted`.
    await Promise.all(getApps().map((app) => deleteApp(app)));

    await expect(started.close()).resolves.toBeUndefined();
    moduleRef = undefined;

    expect(logged).toHaveBeenCalledOnce();
    expect(logged.mock.calls[0]).toEqual([
      'Could not delete the Firebase app while shutting down; shutting down anyway.',
    ]);
  });
});
