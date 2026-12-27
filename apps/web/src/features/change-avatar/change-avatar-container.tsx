import type { Avatar } from '@cocotta/contracts';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import type { SaveFailureId } from '../onboarding/onboarding';
import { photoFaultOf } from '../recipes/photo-file';
import { openedFromCard } from '../recipes/recipe-routes';
import { waitValues } from '../recipes/wait-values';
import { loadAccount } from '../settings/settings';
import { SETTINGS_PATH } from '../sign-in/return-path';
import {
  AVATAR_PATH,
  AVATAR_PHOTO_PATH,
  handOverSavedAvatar,
  isSettingsTwoBack,
  photoEntryState,
} from './avatar-state';
import { saveAvatar, saveAvatarPhoto, type AvatarRefusal } from './change-avatar';
import {
  ChooseAvatarView,
  choiceOf,
  OwnPhotoView,
  type AvatarFailure,
  type ChoiceKey,
} from './change-avatar-view';

interface ChangeAvatarContainerProps {
  client: ApiClient;
  reportError?: ReportHandledError | undefined;
  /** `photo` on «Tu foto», and nothing on «Tu imagen». */
  step: string | undefined;
}

type Load =
  | { readonly status: 'loading' }
  | { readonly status: 'failed'; readonly errorId: SaveFailureId }
  | { readonly status: 'loaded'; readonly alias: string; readonly avatar: Avatar };

/** A photo that the person has just chosen, and the one that they had chosen before it. */
interface ChosenPhoto {
  readonly file: File;
  readonly src: string;
  readonly before: ChosenPhoto | undefined;
}

/** `keep`: it is about a photo that is no longer there, so it is said on «Tu imagen». */
type Failure = AvatarFailure & { readonly keep?: true };

/**
 * «Tu imagen» and «Tu foto» (a2 to a5 of M4, D-AVATAR), behind `RequireSession`. Nothing changes until
 * «Guardar», which goes back to «Perfil»; with nothing to change, it only goes back. The photo lives here
 * until it is sent, so leaving «Tu foto», with «Volver» or with «Atrás», drops it and stops sending it.
 */
export function ChangeAvatarContainer({ client, reportError, step }: ChangeAvatarContainerProps) {
  const [, navigate] = useLocation();
  const entry = useHistoryState<unknown>();
  const onPhoto = step !== undefined;
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [picked, setPicked] = useState<ChoiceKey>();
  const [photo, setPhoto] = useState<ChosenPhoto>();
  const [failure, setFailure] = useState<Failure>();
  const [saving, setSaving] = useState(false);
  // One save at a time. A ref, so that two presses before React renders still save once.
  const request = useRef<AbortController>(undefined);
  // The API may have saved an image whose answer did not arrive, so the one of the account is not sure.
  const unsure = useRef(false);
  const urls = useRef<string[]>([]);
  const returning = useRef(false);
  const onScreen = useOnScreen();

  useEffect(() => {
    let current = true;
    void loadAccount({ client, reportError }).then((outcome) => {
      if (!current) return;
      setLoad(
        outcome.ok
          ? { status: 'loaded', alias: outcome.account.alias, avatar: outcome.account.avatar }
          : { status: 'failed', errorId: outcome.errorId },
      );
    });
    return () => {
      current = false;
    };
  }, [client, reportError]);

  // Before the page is painted, so that «Tu imagen» never shows what was of «Tu foto».
  useLayoutEffect(() => {
    if (!onPhoto) return;
    return () => {
      request.current?.abort();
      request.current = undefined;
      for (const url of urls.current.splice(0)) URL.revokeObjectURL(url);
      setSaving(false);
      setPhoto(undefined);
      setFailure((now) => (now?.keep === true ? now : undefined));
    };
  }, [onPhoto]);

  // «Tu foto» with no photo: the first one could not be opened, or the page was loaded again there.
  const missing = onPhoto && photo === undefined;
  useEffect(() => {
    if (!missing) {
      returning.current = false;
      return;
    }
    if (returning.current) return;
    returning.current = true;
    if (openedFromCard(entry)) window.history.back();
    else navigate(AVATAR_PATH, { replace: true });
  }, [missing, entry, navigate]);

  if (missing) return null;

  function leave() {
    if (onPhoto && isSettingsTwoBack(entry)) window.history.go(-2);
    else if (!onPhoto && openedFromCard(entry)) window.history.back();
    else navigate(SETTINGS_PATH, { replace: true });
  }

  async function save(send: (signal: AbortSignal) => Promise<AvatarRefusal | undefined>) {
    if (request.current !== undefined) return;
    const mine = new AbortController();
    request.current = mine;
    unsure.current = true;
    setSaving(true);
    setFailure(undefined);
    const refusal = await send(mine.signal);
    if (!onScreen.current || mine.signal.aborted) return;
    if (refusal === undefined) {
      // It stays held, and sends nothing more while the screen closes.
      handOverSavedAvatar();
      leave();
      return;
    }
    request.current = undefined;
    setSaving(false);
    setFailure({
      of: 'save',
      errorId: refusal.errorId,
      waitValues: waitValues(refusal.retryAfter),
    });
  }

  function choosePhoto(file: File) {
    const fault = photoFaultOf(file);
    if (fault !== undefined) {
      setFailure({ of: 'photo', errorId: fault });
      return;
    }
    const src = URL.createObjectURL(file);
    urls.current.push(src);
    setFailure(undefined);
    setPhoto({ file, src, before: photo });
    if (!onPhoto) navigate(AVATAR_PHOTO_PATH, { state: photoEntryState(entry) });
  }

  if (photo !== undefined && onPhoto) {
    return (
      <OwnPhotoView
        src={photo.src}
        saving={saving}
        failure={failure}
        onChoosePhoto={choosePhoto}
        onBroken={() => {
          setPhoto(photo.before);
          setFailure({
            of: 'photo',
            errorId: 'receta.form.foto.error.abrir',
            ...(photo.before === undefined && { keep: true }),
          });
        }}
        onSave={() => {
          void save((signal) => saveAvatarPhoto(client, photo.file, signal));
        }}
      />
    );
  }

  const now = load.status === 'loaded' ? choiceOf(load.avatar) : undefined;
  const chosen = picked ?? now;
  return (
    <ChooseAvatarView
      person={load.status === 'loaded' ? load : undefined}
      loadFailureId={load.status === 'failed' ? load.errorId : undefined}
      chosen={chosen}
      saving={saving}
      failure={failure}
      onChoose={(key) => {
        if (!saving) setPicked(key);
      }}
      onChoosePhoto={choosePhoto}
      onSave={() => {
        const unchanged = chosen === now && !unsure.current;
        if (chosen === undefined || unchanged || chosen === 'photo') {
          leave();
          return;
        }
        void save(() =>
          saveAvatar(
            client,
            chosen === 'initial' ? { kind: 'initial' } : { kind: 'drawing', drawing: chosen },
          ),
        );
      }}
    />
  );
}
