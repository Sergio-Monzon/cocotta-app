import { checkPassword } from '@cocotta/domain';
import { describe, expect, it } from 'vitest';

import {
  nodeRandomBytes,
  nodeRandomPasswords,
  randomAccountIds,
  sha256InvitationCodeHash,
} from '../../../../src/accounts/adapters/crypto/node-crypto.js';

describe('The hash of an invitation code (ADR-0011)', () => {
  // The test vector of FIPS 180-2 for «abc», so that the table and the script of T9 agree with any
  // other SHA-256.
  it('is the SHA-256 of the text, in 32 bytes', () => {
    const hash = sha256InvitationCodeHash.of('abc');

    expect(hash).toHaveLength(32);
    expect(Buffer.from(hash).toString('hex')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('The id of a new account (ADR-0011)', () => {
  it('is a random UUID, within the 128 characters that createUser takes', () => {
    const ids = Array.from({ length: 100 }, () => randomAccountIds.next());

    for (const id of ids) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('The random bytes of an invitation code (T9)', () => {
  it('gives as many bytes as asked, different each time', () => {
    const draws = Array.from({ length: 100 }, () => nodeRandomBytes.next(24));

    for (const bytes of draws) expect(bytes).toHaveLength(24);
    expect(new Set(draws.map((bytes) => Buffer.from(bytes).toString('hex'))).size).toBe(100);
  });
});

describe('The drawn password of a private demo account (T9, D3)', () => {
  it('has 20 characters of base64url, 120 bits, different each time', () => {
    const passwords = Array.from({ length: 100 }, () => nodeRandomPasswords.next());

    for (const password of passwords) expect(password).toMatch(/^[A-Za-z0-9_-]{20}$/);
    expect(new Set(passwords).size).toBe(100);
  });

  it('keeps the password policy (D-PASSWORD15)', () => {
    expect(checkPassword(nodeRandomPasswords.next())).toEqual({ ok: true });
  });
});
