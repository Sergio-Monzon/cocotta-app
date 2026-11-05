export interface HealthStatus {
  readonly status: 'ok';
}

/** Liveness check: answering at all is the proof, so it has no ports and checks no dependency. */
export class GetHealth {
  execute(): HealthStatus {
    return { status: 'ok' };
  }
}
