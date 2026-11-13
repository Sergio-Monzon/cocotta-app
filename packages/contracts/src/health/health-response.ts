import { z } from 'zod';

/** Liveness only: the process is up and answering. It says nothing about the database or others. */
export const healthResponseSchema = z.object({ status: z.literal('ok') });

export type HealthResponse = z.infer<typeof healthResponseSchema>;
