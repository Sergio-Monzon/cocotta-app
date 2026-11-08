// First, so that Sentry starts before anything else loads, when it has a DSN (ADR-0006).
import './instrument.js';

import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';

import { AppModule } from './app.module.js';
import { corsOptions } from './shared/http/cors.js';

const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());

app.enableCors(corsOptions(process.env.CORS_ALLOWED_ORIGINS));

// Docker and Cloud Run reach the server from outside the container, so it cannot listen only on
// localhost, and Cloud Run chooses the port through `PORT`.
await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
