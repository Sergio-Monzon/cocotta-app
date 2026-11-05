import { describe, expect, it } from 'vitest';

import { GetHealth } from '../../src/health/application/use-cases/get-health.js';

describe('GetHealth', () => {
  it('reports that the process is up, with no framework around it', () => {
    expect(new GetHealth().execute()).toEqual({ status: 'ok' });
  });
});
