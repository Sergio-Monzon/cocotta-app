import type { Access } from './access.js';

// The authorization matrix (Plan del TFM, «Autorización»): who may call each endpoint of the API,
// written down in one place for the PO to read and review. It is the source of the `security` of
// each operation of the OpenAPI document, and three checks keep it true:
//
// - `pnpm openapi:generate` fails for an endpoint that is not here;
// - a test fails if this list and `apps/api/openapi.json` do not name the same operations;
// - another test sends each endpoint here a request with no session, one with an unverified email,
//   one with a verified email, one whose session was revoked and one whose sign-in is not recent,
//   and fails if the guard does not answer as `access` says, which is what the decorators of its route decide (`access.ts`).
//
// A new endpoint joins this list with its route, in the same commit.

/** An endpoint and what it asks for. */
export interface AuthorizationEntry {
  /** As OpenAPI writes it. */
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** As OpenAPI writes it, with `{name}` for each parameter. */
  path: string;
  access: Access;
}

export const AUTHORIZATION_MATRIX: readonly AuthorizationEntry[] = [
  // Liveness, for Cloud Run and the web, with no session and nothing about anyone.
  { method: 'GET', path: '/health', access: 'public' },
  // The sign-up: whoever has an invitation has no session yet (D-REGISTRO, ADR-0011).
  { method: 'POST', path: '/accounts', access: 'public' },
  // The account of the session, also with the email not verified yet: it tells the web to show the
  // screen that asks for it (D-PASSWORD).
  { method: 'GET', path: '/me', access: 'signed-in' },
  // What Ajustes changes: the zone, the answer of 17a, the choices of ACC-1 and the image of the person
  // (D-TZ, D-ONBOARDINGAJUSTES, D-ACCSYNCAPI, D-AVATAR). A photo of their own is a file, so it has its
  // own route.
  { method: 'PATCH', path: '/me', access: 'verified' },
  { method: 'PUT', path: '/me/photo', access: 'verified' },
  // The alias, whose old one is retired for good: a session that was not revoked (D-FRESHSESSION).
  { method: 'PATCH', path: '/me/alias', access: 'fresh-session' },
  // Deleting the account, which nothing undoes: a session that was not revoked and a sign-in of 5
  // minutes ago at most, the password typed again just before (D-DELETERECENT, D-DELETEAPI).
  { method: 'DELETE', path: '/me', access: 'recent-sign-in' },
  // The curated list of ingredients, the same for everyone and about no one. Only whoever writes a
  // recipe needs it, so it is not public (ADR-0015).
  { method: 'GET', path: '/ingredients', access: 'verified' },
  // What was published, which anyone reads with no session (D-PUBLICREAD, ADR-0018). They ask views
  // that hold no private recipe, and of an account only its alias and its image.
  { method: 'GET', path: '/public/recipes', access: 'public' },
  // A search. It changes nothing: it is a POST so that the filters go in its body (ADR-0018 § 8).
  { method: 'POST', path: '/public/recipes/search', access: 'public' },
  { method: 'GET', path: '/public/recipes/{id}', access: 'public' },
  { method: 'GET', path: '/public/profiles/{alias}', access: 'public' },
  // The collections that their owner made public, from two views of their own (ADR-0019 § 4).
  { method: 'GET', path: '/public/profiles/{alias}/collections', access: 'public' },
  { method: 'GET', path: '/public/collections', access: 'public' },
  { method: 'GET', path: '/public/collections/{id}', access: 'public' },
  // The private recipes of the session (UXP-1). The use case asks for them by its account, so one of
  // someone else answers 404, the same as one that never was (ADR-0015).
  { method: 'GET', path: '/recipes', access: 'verified' },
  { method: 'POST', path: '/recipes', access: 'verified' },
  { method: 'GET', path: '/recipes/{id}', access: 'verified' },
  { method: 'PUT', path: '/recipes/{id}', access: 'verified' },
  { method: 'DELETE', path: '/recipes/{id}', access: 'verified' },
  // Only its author makes a recipe public or private (ADR-0018). Reading a public one has its own routes.
  { method: 'PUT', path: '/recipes/{id}/publication', access: 'verified' },
  { method: 'DELETE', path: '/recipes/{id}/publication', access: 'verified' },
  { method: 'PUT', path: '/recipes/{id}/photo', access: 'verified' },
  { method: 'DELETE', path: '/recipes/{id}/photo', access: 'verified' },
  // The collections of the session, also the public ones, which only their owner changes (ADR-0019). One
  // of someone else answers 404.
  { method: 'GET', path: '/collections', access: 'verified' },
  { method: 'POST', path: '/collections', access: 'verified' },
  { method: 'GET', path: '/collections/{id}', access: 'verified' },
  { method: 'PUT', path: '/collections/{id}', access: 'verified' },
  { method: 'DELETE', path: '/collections/{id}', access: 'verified' },
  // Which of its recipes can represent it: only public ones.
  { method: 'GET', path: '/collections/{id}/covers', access: 'verified' },
  // In which of them a recipe is, its own or a public one. A recipe that the account cannot see is
  // never added, and nothing says whether it exists.
  { method: 'GET', path: '/recipes/{id}/collections', access: 'verified' },
  { method: 'PATCH', path: '/recipes/{id}/collections', access: 'verified' },
  // The marks of the session (ADR-0021): on a public recipe or its own, and only its own marks.
  { method: 'GET', path: '/recipes/{id}/marks', access: 'verified' },
  { method: 'POST', path: '/recipes/{id}/marks', access: 'verified' },
  { method: 'DELETE', path: '/recipes/{id}/marks/{day}', access: 'verified' },
];
