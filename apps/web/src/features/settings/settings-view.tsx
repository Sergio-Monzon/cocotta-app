import type { Avatar as Image } from '@cocotta/contracts';
import { useEffect, useId, useRef } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { Avatar } from '../../shared/ui/atoms/avatar/avatar';
import { Button } from '../../shared/ui/atoms/button/button';
import { Link } from '../../shared/ui/atoms/link/link';
import { OnboardingOptions } from '../../shared/ui/molecules/onboarding-options/onboarding-options';
import { Status } from '../../shared/ui/molecules/status/status';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import { ALIAS_SIGIL, CHANGE_ALIAS_PATH } from '../change-alias/alias-state';
import { AVATAR_PATH } from '../change-avatar/avatar-state';
import { DELETE_ACCOUNT_PATH } from '../delete-account/delete-account-route';
import {
  ONBOARDING_OPTIONS as OPTIONS,
  type OnboardingAnswer,
  type SaveFailureId,
} from '../onboarding/onboarding';
import { FROM_CARD_STATE, profileHref } from '../recipes/recipe-routes';
import { dayOf, type NamedZone } from './settings';
import styles from './settings-view.module.css';

/** What Ajustes shows of the account once `GET /me` has answered. */
export interface SettingsAccount {
  /** The alias in its stored form, which the view writes after its «@». */
  alias: string;
  /** The image that goes with it (D-AVATAR). */
  avatar: Image;
  /** It has just been changed, for «Hecho:» at the top (a3 of M4). */
  avatarDone?: boolean | undefined;
  /** Whether it can change today, and from which local day it can (D-ALIASFREQ). */
  aliasChange: { allowed: boolean; firstAllowedOn: string };
  /** The alias that c11 just saved, for «Hecho:» under the alias. None, if it did not come from c11. */
  aliasDone?: string | undefined;
  /** The option of 17a that shows chosen: the saved one, or the one being saved. None, if none. */
  answer?: OnboardingAnswer | undefined;
  /** While the choice is saved: the options are inactive. */
  answerSaving: boolean;
  /** Under the options: «Hecho:» once it is saved, or why it could not be. */
  answerStatus?: 'done' | SaveFailureId | undefined;
  /** The zone in force, with its name. */
  zone: NamedZone;
  /** The change of zone that waits for its day (D-TZ). */
  pendingZone?: { zone: NamedZone; startsOn: string } | undefined;
  /** The zone of the device, when «Usar la de este dispositivo» is offered (D-TZPICK, c12). */
  deviceZone?: NamedZone | undefined;
  /** While the zone of the device is sent: the button is inactive. */
  zoneSaving: boolean;
  /** Why the zone could not be sent. */
  zoneFailureId?: SaveFailureId | undefined;
}

export interface SettingsViewProps {
  /** While it signs out: «Cerrar sesión» is inactive, and keeps the focus. */
  leaving: boolean;
  /** It could not sign out: `comun.error_servidor`, above «Cerrar sesión». */
  failed: boolean;
  /** The account, once it is read. Without it, only «Cuenta» shows. */
  account?: SettingsAccount | undefined;
  /** Whether the alias has a public profile, once it is known: it needs a public recipe. */
  hasProfile?: boolean | undefined;
  /** Why the account could not be read, in place of its sections. */
  loadFailureId?: SaveFailureId | undefined;
  /**
   * «Cambiar el alias» was followed with a plain click or key: c11 opens from here. Optional, so that
   * a story needs nothing.
   */
  onChangeAlias?: (() => void) | undefined;
  /**
   * «Borrar la cuenta» was followed with a plain click or key: the screen opens c13 itself, marked as
   * opened from here. Optional, so that a story needs nothing: without it, the link opens c13.
   */
  onDeleteAccount?: (() => void) | undefined;
  onSignOut: () => void;
  /** The option that a press or an arrow key chooses, which is saved at once. */
  onChooseAnswer: (answer: OnboardingAnswer) => void;
  /** «Usar la de este dispositivo» was pressed. */
  onUseDeviceZone: () => void;
  /** «Abrir los ajustes de accesibilidad» was pressed: the button, for the focus to come back. */
  onOpenAccessibility: (button: HTMLElement | null) => void;
}

/** u3 and u4 of M4: the way to one's own public profile, or why there is none yet. */
function OwnProfile({ alias, has }: { alias: string; has: boolean | undefined }) {
  return (
    // Its place is there before it is known, so that nothing moves then.
    <span className={styles.profile}>
      {has === true && (
        <Link href={profileHref(alias)} labelId="perfil.propio.publico" state={FROM_CARD_STATE} />
      )}
      {has === false && <FormattedMessage id="perfil.propio.sin_publicar" />}
    </span>
  );
}

/**
 * c10, Perfil › Ajustes, and c12, with another zone on the device (G2 § 15): the alias as the title,
 * with the way to its public profile (u3 of M4), «Ajustes»
 * and its sections, each a `FormPageGroup` with its `h3`, in the order of G2: «Alias», «¿Cómo sueles
 * cocinar?», «Zona horaria», «Accesibilidad» and «Cuenta», which ends the page with «Borrar la
 * cuenta», a link to c13 (D-DELETE).
 *
 * Until the account is read, or when it cannot be, the sections that depend on it do not show: the
 * title and «Cuenta», which does not need it, so «Cerrar sesión» and «Borrar la cuenta» are always
 * there. G2 draws neither
 * state, so the failure takes the place of the sections with the error of the form (`comun.*`).
 */
export function SettingsView({
  leaving,
  failed,
  account,
  hasProfile,
  loadFailureId,
  onChangeAlias,
  onDeleteAccount,
  onSignOut,
  onChooseAnswer,
  onUseDeviceZone,
  onOpenAccessibility,
}: SettingsViewProps) {
  const intl = useIntl();
  const helpId = useId();
  const questionId = useId();
  const accessibilityButton = useRef<HTMLButtonElement>(null);
  const zoneValue = useRef<HTMLParagraphElement>(null);

  // «Usar la de este dispositivo» goes once it is sent, and with it the focus that it had: the
  // zone, with the change under it, takes it, so that the focus is not lost to the page.
  const offered = account?.deviceZone !== undefined;
  const wasOffered = useRef(offered);
  useEffect(() => {
    if (wasOffered.current && !offered && document.activeElement === document.body) {
      zoneValue.current?.focus();
    }
    wasOffered.current = offered;
  }, [offered]);

  /** A zone as `ajustes.zona.valor` writes it: its identifier and its name. */
  const zoneText = (zone: NamedZone) =>
    intl.formatMessage({ id: 'ajustes.zona.valor' }, { id: zone.id, nombre: zone.name });

  const page = (
    <FormPage
      // The same title when the alias arrives, so that it keeps the focus.
      titleId={account === undefined ? 'nav.perfil' : 'perfil.alias'}
      titleValues={account === undefined ? {} : { alias: account.alias }}
      picture={
        account === undefined ? undefined : (
          <Avatar alias={account.alias} avatar={account.avatar} large />
        )
      }
      lead={
        account === undefined ? undefined : <OwnProfile alias={account.alias} has={hasProfile} />
      }
    >
      <h2 className={styles.settings}>
        <FormattedMessage id="ajustes.titulo" />
      </h2>
      {account === undefined ? (
        <FormPageGroup>
          {/* Always on the page, so that its live regions are there before the failure. */}
          <Status tone="error">
            {loadFailureId === undefined ? undefined : <FormattedMessage id={loadFailureId} />}
          </Status>
        </FormPageGroup>
      ) : (
        <>
          <div className={styles.row}>
            <h3 className={styles.section}>
              <FormattedMessage id="ajustes.imagen" />
            </h3>
            <Link
              href={AVATAR_PATH}
              labelId="ajustes.imagen.cambiar"
              nameId="ajustes.imagen.cambiar.a11y"
              state={FROM_CARD_STATE}
            />
          </div>
          <FormPageGroup>
            <h3 className={styles.section}>
              <FormattedMessage id="ajustes.alias" />
            </h3>
            <p className={styles.value}>{ALIAS_SIGIL + account.alias}</p>
            {account.aliasChange.allowed ? (
              // The `Link` atom takes no click handler, so a click that bubbles up from it is read here.
              // A click with a modifier or another button opens elsewhere, not from this page.
              <span
                onClick={(event) => {
                  const plain =
                    event.button === 0 &&
                    !event.metaKey &&
                    !event.ctrlKey &&
                    !event.shiftKey &&
                    !event.altKey;
                  if (plain) onChangeAlias?.();
                }}
              >
                <Link href={CHANGE_ALIAS_PATH} labelId="ajustes.alias.cambiar" />
              </span>
            ) : (
              <p className={styles.help}>
                <FormattedMessage
                  id="ajustes.alias.proximo"
                  values={{ fecha: dayOf(account.aliasChange.firstAllowedOn) }}
                />
              </p>
            )}
            <Status tone="success">
              {account.aliasDone === undefined ? undefined : (
                <FormattedMessage
                  id="alias.cambiar.hecho"
                  values={{ alias: ALIAS_SIGIL + account.aliasDone }}
                />
              )}
            </Status>
          </FormPageGroup>

          <FormPageGroup>
            <h3 id={questionId} className={styles.section}>
              <FormattedMessage id="onboarding.pregunta" />
            </h3>
            <p className={styles.help}>
              <FormattedMessage id="ajustes.onboarding.ayuda" />
            </p>
            <div className={styles.item}>
              <OnboardingOptions
                aria-labelledby={questionId}
                options={OPTIONS}
                value={account.answer}
                inactive={account.answerSaving}
                onChange={(value) => {
                  const chosen = OPTIONS.find((choice) => choice.value === value);
                  if (chosen !== undefined) onChooseAnswer(chosen.value);
                }}
              />
              {/* Always on the page, so that its live regions are there before the first message. */}
              <div className={account.answerStatus === undefined ? undefined : styles.below}>
                <Status tone="success">
                  {account.answerStatus === 'done' ? (
                    <FormattedMessage id="ajustes.onboarding.hecho" />
                  ) : undefined}
                </Status>
                <Status tone="error">
                  {account.answerStatus === undefined ||
                  account.answerStatus === 'done' ? undefined : (
                    <FormattedMessage id={account.answerStatus} />
                  )}
                </Status>
              </div>
            </div>
          </FormPageGroup>

          <FormPageGroup>
            <h3 className={styles.section}>
              <FormattedMessage id="ajustes.zona" />
            </h3>
            <p ref={zoneValue} tabIndex={-1} className={styles.value}>
              {zoneText(account.zone)}
            </p>
            <p className={styles.help}>
              <FormattedMessage id="ajustes.zona.ayuda" />
            </p>
            <div className={styles.item}>
              {account.deviceZone !== undefined && (
                <Button
                  variant="secondary"
                  labelId="ajustes.zona.dispositivo"
                  values={{ zona: zoneText(account.deviceZone) }}
                  inactive={account.zoneSaving}
                  onClick={onUseDeviceZone}
                />
              )}
              {/* Always on the page, so that its live regions are there before the first message. */}
              <div
                className={
                  account.pendingZone === undefined && account.zoneFailureId === undefined
                    ? undefined
                    : account.deviceZone === undefined
                      ? undefined
                      : styles.below
                }
              >
                <Status tone="info">
                  {account.pendingZone === undefined ? undefined : (
                    <FormattedMessage
                      id="ajustes.zona.pendiente"
                      values={{
                        fecha: dayOf(account.pendingZone.startsOn),
                        zona: zoneText(account.pendingZone.zone),
                      }}
                    />
                  )}
                </Status>
                <Status tone="error">
                  {account.zoneFailureId === undefined ? undefined : (
                    <FormattedMessage id={account.zoneFailureId} />
                  )}
                </Status>
              </div>
            </div>
          </FormPageGroup>

          <FormPageGroup>
            <h3 className={styles.section}>
              <FormattedMessage id="ajustes.accesibilidad" />
            </h3>
            <p className={styles.help}>
              <FormattedMessage id="ajustes.accesibilidad.ayuda" />
            </p>
            <Button
              ref={accessibilityButton}
              variant="secondary"
              labelId="ajustes.accesibilidad.abrir"
              onClick={() => {
                onOpenAccessibility(accessibilityButton.current);
              }}
            />
          </FormPageGroup>
        </>
      )}

      <FormPageGroup>
        <h3 className={styles.section}>
          <FormattedMessage id="ajustes.cuenta" />
        </h3>
        <div className={styles.send}>
          {/* Always on the page, so that its live regions are there before the first message. */}
          <div className={failed ? styles.message : undefined}>
            <Status tone="error">
              {failed ? <FormattedMessage id="comun.error_servidor" /> : undefined}
            </Status>
          </div>
          <Button
            variant="neutral"
            labelId="sesion.cerrar"
            inactive={leaving}
            onClick={onSignOut}
            aria-describedby={helpId}
          />
        </div>
        <p id={helpId} className={styles.help}>
          <FormattedMessage id="sesion.cerrar.ayuda" />
        </p>
        {/* Before the router sees a plain click or key: the screen opens c13 itself, with the mark
            of Ajustes in its entry of the history, which `Link` of `shared/ui` cannot carry. A click
            with a modifier or another button stays the browser's, as the router leaves it. */}
        <span
          onClickCapture={(event) => {
            const plain =
              event.button === 0 &&
              !event.metaKey &&
              !event.ctrlKey &&
              !event.shiftKey &&
              !event.altKey;
            if (!plain || onDeleteAccount === undefined) return;
            event.preventDefault();
            onDeleteAccount();
          }}
        >
          <Link href={DELETE_ACCOUNT_PATH} labelId="cuenta.borrar.titulo" />
        </span>
      </FormPageGroup>
    </FormPage>
  );

  const imageChanged = account?.avatarDone === true;
  return (
    <>
      {/* Always on the page, so that its live regions are there before the message. */}
      <div className={imageChanged ? styles.done : undefined}>
        <Status tone="success">
          {imageChanged && <FormattedMessage id="ajustes.imagen.hecho" />}
        </Status>
      </div>
      {page}
    </>
  );
}
