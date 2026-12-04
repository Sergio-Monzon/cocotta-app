import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from 'react';

import { CodedError } from '../errors/coded-error';
import { CODES } from '../errors/codes';
import type { Session, SessionActions, SessionState } from './session';

const SessionContext = createContext<Session | null>(null);

interface SessionProviderProps {
  /** The session of the page, which `main.tsx` creates once, with the loader of the SDK. */
  session: Session;
  children: ReactNode;
}

/**
 * Starts following the session once the page is on screen, and gives it to `useSession`. The SDK
 * weighs about a third of the rest of the JavaScript, so it never loads while the page renders: the
 * effect runs after the first render, and the page does not wait for the SDK to arrive (ADR-0011).
 */
export function SessionProvider({ session, children }: SessionProviderProps) {
  useEffect(() => session.follow(), [session]);
  return <SessionContext value={session}>{children}</SessionContext>;
}

function missingProvider(): never {
  throw new CodedError(CODES.SESSION_PROVIDER_MISSING);
}

/** The state of the session, which renders again whenever it changes. */
export function useSession(): SessionState {
  const session = useContext(SessionContext) ?? missingProvider();
  return useSyncExternalStore(session.subscribe, session.state);
}

/** Signing in and out with the session of the page, never with the SDK (ADR-0011). */
export function useSessionActions(): SessionActions {
  const session = useContext(SessionContext) ?? missingProvider();
  return session;
}
