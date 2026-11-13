// First, so that Sentry starts before anything else loads, when it has a DSN (ADR-0006).
import './instrument.js';

import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';

import { AppModule } from './app.module.js';
import { corsOptions } from './shared/http/cors.js';
import { parsePort } from './shared/http/port.js';

// Read before the app is created: a value that is not a port stops the API with a clear message.
const port = parsePort(process.env.PORT);

const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());

app.enableCors(corsOptions(process.env.CORS_ALLOWED_ORIGINS));

// Cloud Run and Docker stop a container with SIGTERM, and kill it if it is still running 10 seconds
// later. With this, the signal closes the server and runs the shutdown hooks of NestJS before the
// process ends. Without it, Node ends at once, or, as the first process of a container, ignores the
// signal until it is killed.
app.enableShutdownHooks();

// Docker and Cloud Run reach the server from outside the container, so it cannot listen only on
// localhost, and Cloud Run chooses the port through `PORT`.
await app.listen(port, '0.0.0.0');
