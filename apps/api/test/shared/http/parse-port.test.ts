import { describe, expect, it } from 'vitest';

import { parsePort } from '../../../src/shared/http/port.js';

describe('parsePort', () => {
  it('listens on 3000, the port of the local environment, when PORT is not set', () => {
    expect(parsePort(undefined)).toBe(3000);
  });

  it.each([
    ['1', 1],
    ['3000', 3000],
    ['8080', 8080],
    ['65535', 65535],
  ])('reads %j as port %i', (value, port) => {
    expect(parsePort(value)).toBe(port);
  });

  // Cloud Run and Compose always set PORT, so a value that is not a port is a mistake. Passing it on
  // would start a server on some other port, or on a random one, that nobody reaches.
  it.each([
    ['an empty value', ''],
    ['only spaces', '   '],
    ['spaces around the number', ' 3000 '],
    ['port 0, which picks a random port', '0'],
    ['a port above 65535', '65536'],
    ['a sign', '+3000'],
    ['a negative number', '-1'],
    ['a decimal', '3000.5'],
    ['an exponent', '3e3'],
    ['a hexadecimal number', '0x0bb8'],
    ['letters', 'http'],
  ])('rejects %s, naming PORT and the value', (_name, value) => {
    expect(() => parsePort(value)).toThrow(`PORT has an invalid value, "${value}"`);
  });
});
