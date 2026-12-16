import { config } from 'zod';

// Zod 4 tries `new Function('')` when it defines an object schema, to know whether it can compile a
// faster parser. The content security policy of the web refuses `eval`, so the attempt fails, and
// although Zod catches it and parses without compiling, the browser reports it as a violation
// (ADR-0014). `jitless` tells Zod not to try. Zod decides when it defines each schema, so this runs
// before `@cocotta/contracts` defines its own: `main.tsx` imports this file first.
config({ jitless: true });
