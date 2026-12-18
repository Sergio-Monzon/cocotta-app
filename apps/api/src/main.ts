// First, so that Sentry starts before anything else loads, when it has a DSN (ADR-0006).
import './instrument.js';

import { readIdentitySettings } from './accounts/adapters/identity/identity-settings.js';
import { createApp } from './create-app.js';
import { readPhotoStorageSettings } from './recipes/adapters/storage/photo-storage-settings.js';
import { parseDatabaseUrl } from './shared/database/database-url.js';
import { corsOptions } from './shared/http/cors.js';
import { parsePort } from './shared/http/port.js';

// Read before the app is created: a value that cannot be right stops the API with a clear message,
// or, for the database, with a code that never repeats the URL or its password.
const port = parsePort(process.env.PORT);
const databaseUrl = parseDatabaseUrl(process.env.DATABASE_URL);
const cors = corsOptions(process.env.CORS_ALLOWED_ORIGINS);
// Also refuses the variable of the Firebase Auth emulator in Cloud Run or with a project that is not
// a `demo-` one, because with it the Admin SDK accepts unsigned tokens (ADR-0011).
const identity = readIdentitySettings(process.env);
// Where the photos of the recipes are kept. In Cloud Run it must be https (ADR-0016).
const photos = readPhotoStorageSettings(process.env);

const app = await createApp({ databaseUrl, identity, photos, cors });

// Docker and Cloud Run reach the server from outside the container, so it cannot listen only on
// localhost, and Cloud Run chooses the port through `PORT`.
await app.listen(port, '0.0.0.0');
