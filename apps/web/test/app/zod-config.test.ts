import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';
import { config } from 'zod';

// Zod tries `new Function('')` when it defines an object schema, to know whether it can compile a
// faster parser. The content security policy refuses `eval`, and the browser reports the attempt as
// a violation even though Zod catches it (ADR-0014). `src/app/zod-config.ts` tells Zod not to try.

const MAIN = readFileSync(join(import.meta.dirname, '../../src/main.tsx'), 'utf8');

/** How many times `body` called the `Function` constructor, which the policy refuses as `eval`. */
async function functionCallsDuring(body: () => Promise<void>): Promise<number> {
  const original = globalThis.Function;
  let calls = 0;
  globalThis.Function = new Proxy(original, {
    construct(target, args: string[]) {
      calls += 1;
      return Reflect.construct(target, args);
    },
    apply(target, self, args: string[]): unknown {
      calls += 1;
      return Reflect.apply(target, self, args);
    },
  });
  try {
    await body();
  } finally {
    globalThis.Function = original;
  }
  return calls;
}

describe('the settings of Zod in the web', () => {
  it('keep Zod from compiling code while the contracts define and parse their schemas', async () => {
    const calls = await functionCallsDuring(async () => {
      await import('../../src/app/zod-config');
      const { apiErrorSchema, healthResponseSchema } = await import('@cocotta/contracts');
      healthResponseSchema.parse({ status: 'ok' });
      apiErrorSchema.safeParse({ statusCode: 401, code: 'ACCOUNT_NOT_FOUND' });
    });

    expect(calls).toBe(0);
  });

  it('tell Zod to parse every schema without compiling it', async () => {
    await import('../../src/app/zod-config');

    expect(config().jitless).toBe(true);
  });

  // Zod decides when it defines a schema, so the setting has to come before `@cocotta/contracts`.
  it('come first in main.tsx, before any module that could define a schema', () => {
    const imports = [...MAIN.matchAll(/^import\s+(?:[^';]*?\s+from\s+)?'([^']+)';/gms)].map(
      ([, module]) => module,
    );

    expect(imports[0]).toBe('./app/zod-config');
    expect(imports.filter((module) => module === './app/zod-config')).toHaveLength(1);
  });
});
