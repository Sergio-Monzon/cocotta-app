import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';
import {
  Redirect,
  Route,
  Router,
  Link as RouteLink,
  Switch,
  useRoute,
  type AroundNavHandler,
} from 'wouter';

import {
  AccessibilitySettingsContainer,
  type AccessibilitySettingsContainerProps,
} from '../features/accessibility-settings/accessibility-settings-container';
import { createAccessibilitySheetOpener } from '../features/accessibility-settings/accessibility-sheet-opener';
import { createAccessibilitySync } from '../features/accessibility-sync/accessibility-sync';
import { CHANGE_ALIAS_PATH } from '../features/change-alias/alias-state';
import { AVATAR_PATH, AVATAR_PATHS } from '../features/change-avatar/avatar-state';
import {
  CONFIRM_DELETION_PATH,
  DELETE_ACCOUNT_PATH,
} from '../features/delete-account/delete-account-route';
import { EmailLinkRoute } from '../features/email-action/email-link-route';
import {
  COLLECTION_PATH,
  collectionHref,
  COOKBOOK_PATH,
  EDIT_COLLECTION_PATH,
  NEW_COLLECTION_PATH,
} from '../features/collections/collection-routes';
import { COOK_PATHS } from '../features/cooking/cook-routes';
import { CardBack } from '../features/recipes/card-back';
import { HomeContainer } from '../features/recipes/home-container';
import {
  EDIT_RECIPE_PATH,
  EDIT_RECIPE_PATHS,
  EXPLORE_LATEST_PATH,
  EXPLORE_PATH,
  EXPLORE_QUICK_PATH,
  NEW_RECIPE_PATHS,
  PROFILE_PATH,
  RECIPE_PATH,
  recipeHref,
  RECIPES_PATH,
  REVIEW_RECIPE_PATH,
  screenOf,
  SEARCH_PATH,
  stepOf,
} from '../features/recipes/recipe-routes';
import { ReviewBack } from '../features/recipes/review-back';
import { SessionSlotContainer } from '../features/session/session-slot-container';
import { SignedOutTabView } from '../features/session/signed-out-tab-view';
import {
  AUTH_ACTION_PATH,
  ONBOARDING_PATH,
  RESET_PASSWORD_PATH,
  SETTINGS_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
  VERIFY_EMAIL_PATH,
} from '../features/sign-in/return-path';
import type { ApiClient } from '../shared/api/client';
import { AppIntlProvider } from '../shared/i18n/app-intl-provider';
import type { ReportHandledError } from '../shared/observability/report-errors';
import type { Session } from '../shared/session/session';
import { SessionProvider, useSession } from '../shared/session/session-provider';
import { IconLink } from '../shared/ui/atoms/icon-link/icon-link';
import { ScreenFocus } from '../shared/ui/screen/screen-focus';
import { AppTabs } from './app-tabs';
import styles from './app.module.css';
import { ExpiredSessionGate, GuestRoute, RequireSession, UnverifiedEmailGate } from './route-guard';

/**
 * The screens other than the home page load apart from the entry JavaScript, when the person opens
 * them (ADR-0012). Each is a named export, so it is turned into the default export that `lazy` reads.
 */
const SignInContainer = lazy(() =>
  import('../features/sign-in/sign-in-container').then((module) => ({
    default: module.SignInContainer,
  })),
);
const SignUpContainer = lazy(() =>
  import('../features/sign-up/sign-up-container').then((module) => ({
    default: module.SignUpContainer,
  })),
);
const VerifyEmailContainer = lazy(() =>
  import('../features/verify-email/verify-email-container').then((module) => ({
    default: module.VerifyEmailContainer,
  })),
);
const SettingsContainer = lazy(() =>
  import('../features/settings/settings-container').then((module) => ({
    default: module.SettingsContainer,
  })),
);
const ChangeAliasContainer = lazy(() =>
  import('../features/change-alias/change-alias-container').then((module) => ({
    default: module.ChangeAliasContainer,
  })),
);
const DeleteAccountContainer = lazy(() =>
  import('../features/delete-account/delete-account-container').then((module) => ({
    default: module.DeleteAccountContainer,
  })),
);
const ConfirmDeletionContainer = lazy(() =>
  import('../features/delete-account/confirm-deletion-container').then((module) => ({
    default: module.ConfirmDeletionContainer,
  })),
);
const MyRecipesContainer = lazy(() =>
  import('../features/recipes/my-recipes-container').then((module) => ({
    default: module.MyRecipesContainer,
  })),
);
const CookbookContainer = lazy(() =>
  import('../features/collections/cookbook-container').then((module) => ({
    default: module.CookbookContainer,
  })),
);
const CollectionPage = lazy(() =>
  import('../features/collections/collection-page').then((module) => ({
    default: module.CollectionPage,
  })),
);
const NewCollectionContainer = lazy(() =>
  import('../features/collections/collection-form-container').then((module) => ({
    default: module.NewCollectionContainer,
  })),
);
const EditCollectionContainer = lazy(() =>
  import('../features/collections/collection-form-container').then((module) => ({
    default: module.EditCollectionContainer,
  })),
);
const RecipePage = lazy(() =>
  import('../features/recipes/recipe-page').then((module) => ({
    default: module.RecipePage,
  })),
);
const CookPage = lazy(() =>
  import('../features/cooking/cook-page').then((module) => ({
    default: module.CookPage,
  })),
);
const QuickRecipesContainer = lazy(() =>
  import('../features/recipes/quick-recipes-container').then((module) => ({
    default: module.QuickRecipesContainer,
  })),
);
const SearchContainer = lazy(() =>
  import('../features/recipes/search-container').then((module) => ({
    default: module.SearchContainer,
  })),
);
const ProfileContainer = lazy(() =>
  import('../features/recipes/profile-container').then((module) => ({
    default: module.ProfileContainer,
  })),
);
const ChangeAvatarContainer = lazy(() =>
  import('../features/change-avatar/change-avatar-container').then((module) => ({
    default: module.ChangeAvatarContainer,
  })),
);
const NewRecipeContainer = lazy(() =>
  import('../features/recipes/recipe-form-container').then((module) => ({
    default: module.NewRecipeContainer,
  })),
);
const EditRecipeContainer = lazy(() =>
  import('../features/recipes/recipe-form-container').then((module) => ({
    default: module.EditRecipeContainer,
  })),
);
const OnboardingContainer = lazy(() =>
  import('../features/onboarding/onboarding-container').then((module) => ({
    default: module.OnboardingContainer,
  })),
);
const EmailActionContainer = lazy(() =>
  import('../features/email-action/email-action-container').then((module) => ({
    default: module.EmailActionContainer,
  })),
);
const ResetPasswordContainer = lazy(() =>
  import('../features/reset-password/reset-password-container').then((module) => ({
    default: module.ResetPasswordContainer,
  })),
);
const SessionExpiredContainer = lazy(() =>
  import('../features/session-expired/session-expired-container').then((module) => ({
    default: module.SessionExpiredContainer,
  })),
);

interface AppProps {
  apiClient: ApiClient;
  /** The session of the page, the same one that signs the requests of `apiClient` (ADR-0011). */
  session: Session;
  /** Reports the errors that the page handles but that are bugs. Absent without Sentry. */
  reportError?: ReportHandledError | undefined;
}

/**
 * As the browser does with a link to the page that is open: it takes that page's place in the
 * history instead of adding it again, so that «Atrás» never lands on the same page.
 */
const replaceSamePage: AroundNavHandler = (navigate, to, options) => {
  const samePage = new URL(to, window.location.href).href === window.location.href;
  navigate(to, samePage ? { ...options, replace: true } : options);
};

/**
 * The page and its screens, one for each route of ADR-0012. The choices of ACC-1 go with the
 * account (D-ACCSYNC): the sheet hands over each one that it applies, c1 and c4 what the sign-in
 * finds, and the sync itself listens to the session and the connection for what still waits.
 */
/**
 * The accessibility sheet of the header, told whether a person is signed in, which changes its note
 * (D-ACCSYNC): inside the session's provider, which `App` itself renders.
 */
function HeaderAccessibility(props: Omit<AccessibilitySettingsContainerProps, 'withAccount'>) {
  const signedIn = useSession().status === 'signed-in';
  return <AccessibilitySettingsContainer {...props} withAccount={signedIn} />;
}

/**
 * «Volver» of the page of a recipe: to the card that opened it or, from anywhere else, to «Mis recetas»,
 * or home for whoever has none.
 */
function RecipeBack() {
  const signedOut = useSession().status === 'signed-out';
  return <CardBack fallback={signedOut ? '/' : RECIPES_PATH} />;
}

/** The same, of a collection: from anywhere else, to «Tu recetario». */
function CollectionBack() {
  const signedOut = useSession().status === 'signed-out';
  return <CardBack fallback={signedOut ? '/' : COOKBOOK_PATH} />;
}

/** «Volver» of what hangs from «Tu recetario», which only whoever is signed in has. */
function CookbookBack() {
  if (useSession().status !== 'signed-in') return null;
  return <IconLink href={COOKBOOK_PATH} name="atras" labelId="comun.volver" />;
}

/** «Volver» of «Tu imagen», to «Perfil», and of «Tu foto», to «Tu imagen». */
function AvatarBack({ onPhoto }: { onPhoto: boolean }) {
  if (useSession().status !== 'signed-in') return null;
  return <CardBack fallback={onPhoto ? AVATAR_PATH : SETTINGS_PATH} />;
}

interface PageProps {
  /** The header of every screen but «Cocinar ahora», which has its own and fills the window (G2 § 9). */
  header: ReactNode;
  /** What stays of it there: the accessibility sheet, which «Aa» opens. */
  sheet: ReactNode;
  children: ReactNode;
}

function Page({ header, sheet, children }: PageProps) {
  const [cooking] = useRoute(COOK_PATHS);
  return (
    <div className={cooking ? styles.cooking : styles.page}>
      {cooking ? sheet : header}
      {children}
    </div>
  );
}

export function App({ apiClient, session, reportError }: AppProps) {
  const [accessibilitySync] = useState(() =>
    createAccessibilitySync({ session, client: apiClient, reportError }),
  );
  useEffect(() => accessibilitySync.follow(), [accessibilitySync]);
  // The one accessibility sheet is the header's: Ajustes asks it to open through this (D-ACCSYNC).
  const [accessibilitySheet] = useState(createAccessibilitySheetOpener);
  return (
    <AppIntlProvider>
      <SessionProvider session={session}>
        <Router aroundNav={replaceSamePage}>
          <ScreenFocus screenOf={screenOf}>
            <Page
              // «Cocotta», the way home (D-HEADERLINK), and at the top right the place of the
              // session and «Accesibilidad» (G2 § 15, c16).
              header={
                <header className={styles.header}>
                  {/* «Volver», on what is under a tab: on the page of a recipe and on a new one, which
                    goes to «Mis recetas» (G2 § 16, rc4 and rc7), and on the form that changes one,
                    which goes to its page. The review goes back to the screen that opened it. */}
                  <Route path={RECIPE_PATH}>
                    <RecipeBack />
                  </Route>
                  {[PROFILE_PATH, EXPLORE_QUICK_PATH].map((path) => (
                    <Route key={String(path)} path={path}>
                      <CardBack fallback="/" />
                    </Route>
                  ))}
                  {/* What hangs from «Tu recetario» goes back to it, and the form that changes a
                    collection, to its page. */}
                  {[RECIPES_PATH, NEW_COLLECTION_PATH].map((path) => (
                    <Route key={path} path={path}>
                      <CookbookBack />
                    </Route>
                  ))}
                  <Route path={COLLECTION_PATH}>
                    {({ id }) => id !== 'new' && <CollectionBack />}
                  </Route>
                  <Route path={EDIT_COLLECTION_PATH}>
                    {({ id }) => (
                      <IconLink href={collectionHref(id)} name="atras" labelId="comun.volver" />
                    )}
                  </Route>
                  <Route path={EDIT_RECIPE_PATH}>
                    {({ id }) => (
                      <IconLink href={recipeHref(id)} name="atras" labelId="comun.volver" />
                    )}
                  </Route>
                  <Route path={REVIEW_RECIPE_PATH}>{({ id }) => <ReviewBack id={id} />}</Route>
                  <Route path={AVATAR_PATHS}>
                    {({ step }) => <AvatarBack onPhoto={step !== undefined} />}
                  </Route>
                  <RouteLink href="/" className={styles.home}>
                    <FormattedMessage id="app.name" />
                  </RouteLink>
                  <div className={styles.actions}>
                    <SessionSlotContainer />
                    <HeaderAccessibility
                      onApplied={accessibilitySync.changed}
                      opener={accessibilitySheet}
                    />
                  </div>
                </header>
              }
              sheet={
                <HeaderAccessibility
                  onApplied={accessibilitySync.changed}
                  opener={accessibilitySheet}
                  withButton={false}
                />
              }
            >
              <main>
                {/* Nothing shows while a screen that loads apart arrives: its title takes the focus
                    when it does (ADR-0012). c15 takes the place of any screen once the API refuses
                    the session, at the same address (G2 § 15). Inside it, an account whose email
                    is not verified only reaches c7, from any address (D-PASSWORD). */}
                <Suspense fallback={null}>
                  <ExpiredSessionGate
                    expired={<SessionExpiredContainer reportError={reportError} />}
                  >
                    <UnverifiedEmailGate>
                      <Switch>
                        <Route path={EXPLORE_PATH}>
                          {({ view }) => (
                            <HomeContainer
                              inCollections={view !== undefined}
                              client={apiClient}
                              reportError={reportError}
                            />
                          )}
                        </Route>
                        <Route path={SIGN_IN_PATH}>
                          <GuestRoute>
                            {(hold) => (
                              <SignInContainer
                                client={apiClient}
                                reportError={reportError}
                                accessibilitySync={accessibilitySync}
                                holdRoute={hold}
                              />
                            )}
                          </GuestRoute>
                        </Route>
                        {/* c8, which «¿Olvidaste tu contraseña?» opens from c1 (G2 § 15, «El
                            recorrido»): for whoever has no session, as c1. */}
                        <Route path={RESET_PASSWORD_PATH}>
                          <GuestRoute>
                            {() => <ResetPasswordContainer reportError={reportError} />}
                          </GuestRoute>
                        </Route>
                        {/* c4, which «¿Tienes una invitación? Crea tu cuenta» opens from c1 (G2
                            § 15, «El recorrido»): for whoever has no session, as c1, and it holds
                            its route while it creates the account, which signs it in with the
                            address still unverified (D-SIGNUPROUTE, T11.3). */}
                        <Route path={SIGN_UP_PATH}>
                          <GuestRoute>
                            {(hold) => (
                              <SignUpContainer
                                client={apiClient}
                                reportError={reportError}
                                accessibilitySync={accessibilitySync}
                                holdRoute={hold}
                              />
                            )}
                          </GuestRoute>
                        </Route>
                        {/* c9, where the link of each email leads (ADR-0011): with a session or
                            without one, verified or not, so with no guard, and an exception of
                            both gates. Its address loses the code of the link before the screen,
                            which loads apart, is asked for. */}
                        <Route path={AUTH_ACTION_PATH}>
                          <EmailLinkRoute>
                            {(link) => (
                              <EmailActionContainer
                                link={link}
                                client={apiClient}
                                reportError={reportError}
                              />
                            )}
                          </EmailLinkRoute>
                        </Route>
                        {/* c10 and u3, which the tab «Perfil» opens: only an
                            account whose email is verified gets past `UnverifiedEmailGate`. It
                            opens the sheet of the header, never one of its own (D-ACCSYNC). */}
                        <Route path={SETTINGS_PATH}>
                          <RequireSession signedOut={<SignedOutTabView path={SETTINGS_PATH} />}>
                            <SettingsContainer
                              client={apiClient}
                              reportError={reportError}
                              accessibilitySheet={accessibilitySheet}
                            />
                          </RequireSession>
                        </Route>
                        {/* c11, which «Cambiar el alias» of c10 opens, also in the account of the README,
                            whose change the API refuses when it is saved (D-READMEALIASWEB). Without
                            «Volver» in the header: G2 draws «Cancelar» for the way back. */}
                        {/* a2 to a5 of M4, one route, so that what is checked and the photo stay from
                            one to the other. */}
                        <Route path={AVATAR_PATHS}>
                          {({ step }) => (
                            <RequireSession>
                              <ChangeAvatarContainer
                                client={apiClient}
                                reportError={reportError}
                                step={step}
                              />
                            </RequireSession>
                          )}
                        </Route>
                        <Route path={CHANGE_ALIAS_PATH}>
                          <RequireSession>
                            <ChangeAliasContainer client={apiClient} reportError={reportError} />
                          </RequireSession>
                        </Route>
                        {/* c13 and c14, the two steps of deleting the account (D-DELETE), which
                            «Borrar la cuenta» of c10 opens, also in the account of the README, whose
                            deletion the API refuses. Without «Volver» in the header: G2 draws
                            «Volver» and «Cancelar» on the screens. c14 only opens from c13. */}
                        <Route path={DELETE_ACCOUNT_PATH}>
                          <RequireSession>
                            <DeleteAccountContainer client={apiClient} reportError={reportError} />
                          </RequireSession>
                        </Route>
                        <Route path={CONFIRM_DELETION_PATH}>
                          <RequireSession>
                            <ConfirmDeletionContainer
                              client={apiClient}
                              reportError={reportError}
                            />
                          </RequireSession>
                        </Route>
                        {/* «Tu recetario» (c1 of M4), which the tab «Recetario» opens. */}
                        <Route path={COOKBOOK_PATH}>
                          <RequireSession signedOut={<SignedOutTabView path={COOKBOOK_PATH} />}>
                            <CookbookContainer client={apiClient} reportError={reportError} />
                          </RequireSession>
                        </Route>
                        {/* Before the page of a collection, whose pattern would take it for an id. */}
                        <Route path={NEW_COLLECTION_PATH}>
                          <RequireSession>
                            <NewCollectionContainer client={apiClient} reportError={reportError} />
                          </RequireSession>
                        </Route>
                        <Route path={EDIT_COLLECTION_PATH}>
                          {({ id }) => (
                            <RequireSession>
                              <EditCollectionContainer
                                key={id}
                                id={id}
                                client={apiClient}
                                reportError={reportError}
                              />
                            </RequireSession>
                          )}
                        </Route>
                        {/* It needs no session, as the page of a recipe: whoever did not make it sees it
                            if it is public (ADR-0019 § 4). */}
                        <Route path={COLLECTION_PATH}>
                          {({ id }) => (
                            <CollectionPage id={id} client={apiClient} reportError={reportError} />
                          )}
                        </Route>
                        {/* «Mis recetas» (G2 § 16). The page of a recipe, below, needs no session: whoever did
                            not write it sees it if it is public (ADR-0018 § 7). */}
                        <Route path={RECIPES_PATH}>
                          <RequireSession signedOut={<SignedOutTabView path={RECIPES_PATH} />}>
                            <MyRecipesContainer
                              client={apiClient}
                              reportError={reportError}
                              accountId={session.accountId}
                            />
                          </RequireSession>
                        </Route>
                        {/* Before the page of a recipe, whose pattern would take it for an id. The
                            form and its review are one route, so that what is written stays from one
                            to the other (D-PUBLISHFLOW). */}
                        <Route path={NEW_RECIPE_PATHS}>
                          {({ step }) => (
                            <RequireSession>
                              <NewRecipeContainer
                                step={stepOf(step)}
                                client={apiClient}
                                reportError={reportError}
                                accountId={session.accountId}
                              />
                            </RequireSession>
                          )}
                        </Route>
                        <Route path={EDIT_RECIPE_PATHS}>
                          {({ id = '', step }) => (
                            <RequireSession>
                              <EditRecipeContainer
                                key={id}
                                id={id}
                                step={stepOf(step)}
                                client={apiClient}
                                reportError={reportError}
                                accountId={session.accountId}
                              />
                            </RequireSession>
                          )}
                        </Route>
                        <Route path={RECIPE_PATH}>
                          {({ id }) => (
                            <RecipePage id={id} client={apiClient} reportError={reportError} />
                          )}
                        </Route>
                        {/* «Cocinar ahora» and its end (S3 and S8 of M5), for whoever can see the recipe. */}
                        <Route path={COOK_PATHS}>
                          {({ id = '', end }) => (
                            <CookPage
                              id={id}
                              ended={end !== undefined}
                              client={apiClient}
                              reportError={reportError}
                              accessibilitySheet={accessibilitySheet}
                            />
                          )}
                        </Route>
                        <Route path={EXPLORE_LATEST_PATH}>
                          <Redirect to="/" replace />
                        </Route>
                        <Route path={EXPLORE_QUICK_PATH}>
                          <QuickRecipesContainer client={apiClient} reportError={reportError} />
                        </Route>
                        {/* b1 of M4, for anyone. What it searches is never in the address (ADR-0018 § 8). */}
                        <Route path={SEARCH_PATH}>
                          <SearchContainer client={apiClient} reportError={reportError} />
                        </Route>
                        {/* The public profile of an alias, for anyone (ADR-0018 § 7). */}
                        <Route path={PROFILE_PATH}>
                          {({ alias = '', view }) => (
                            <ProfileContainer
                              key={alias}
                              alias={alias}
                              inCollections={view !== undefined}
                              client={apiClient}
                              reportError={reportError}
                            />
                          )}
                        </Route>
                        {/* 17a, the question of onboarding (D-ONBOARDINGROUTE): only an account
                            whose email is verified gets past `UnverifiedEmailGate`. */}
                        <Route path={ONBOARDING_PATH}>
                          <RequireSession>
                            <OnboardingContainer client={apiClient} reportError={reportError} />
                          </RequireSession>
                        </Route>
                        {/* c7, the only screen of an account whose email is not verified
                            (D-PASSWORD), the one address where `UnverifiedEmailGate` lets it
                            stay. */}
                        <Route path={VERIFY_EMAIL_PATH}>
                          <RequireSession>
                            <VerifyEmailContainer client={apiClient} reportError={reportError} />
                          </RequireSession>
                        </Route>
                        {/* G2 has no screen and no text for a page that does not exist, so an
                            address that the app does not know goes home, in its place in the
                            history (ADR-0012), and from there an account whose email is not
                            verified goes to c7. */}
                        <Route>
                          <Redirect to="/" replace />
                        </Route>
                      </Switch>
                    </UnverifiedEmailGate>
                  </ExpiredSessionGate>
                </Suspense>
              </main>
            </Page>
            <AppTabs />
          </ScreenFocus>
        </Router>
      </SessionProvider>
    </AppIntlProvider>
  );
}
