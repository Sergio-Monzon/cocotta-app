import { AVATAR_DRAWINGS, type Avatar as Image, type AvatarDrawing } from '@cocotta/contracts';
import { useId, useRef } from 'react';
import { FormattedMessage } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';
import { Avatar } from '../../shared/ui/atoms/avatar/avatar';
import { Button } from '../../shared/ui/atoms/button/button';
import { Icon } from '../../shared/ui/atoms/icon/icon';
import { LinkButton } from '../../shared/ui/atoms/link-button/link-button';
import { Status } from '../../shared/ui/molecules/status/status';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import type { SaveFailureId } from '../onboarding/onboarding';
import { PhotoInput } from '../recipes/photo-input';
import type { WaitValues } from '../recipes/wait-values';
import type { AvatarRefusal } from './change-avatar';
import styles from './change-avatar-view.module.css';

/** What can be checked: `photo` is the one that the account has now. */
export type ChoiceKey = 'photo' | 'initial' | AvatarDrawing;

export function choiceOf(avatar: Image): ChoiceKey {
  return avatar.kind === 'drawing' ? avatar.drawing : avatar.kind;
}

/** What went wrong, said beside what it is about: the photo that was chosen, or saving. */
export interface AvatarFailure {
  readonly of: 'photo' | 'save';
  readonly errorId: AvatarRefusal['errorId'];
  readonly waitValues?: WaitValues | undefined;
}

const DRAWING_NAMES = {
  tomato: 'imagen.dibujo.tomate',
  lemon: 'imagen.dibujo.limon',
  avocado: 'imagen.dibujo.aguacate',
  broccoli: 'imagen.dibujo.brocoli',
  onion: 'imagen.dibujo.cebolla',
  carrot: 'imagen.dibujo.zanahoria',
  pumpkin: 'imagen.dibujo.calabaza',
  chef_hat: 'imagen.dibujo.gorro',
} as const satisfies Record<AvatarDrawing, MessageId>;

interface Option {
  readonly key: ChoiceKey;
  readonly labelId: MessageId;
  readonly image: Image;
}

/** The photo that they have, if any, then the initial and our drawings. */
function optionsFor(avatar: Image): readonly Option[] {
  return [
    ...(avatar.kind === 'photo'
      ? [{ key: 'photo', labelId: 'imagen.foto', image: avatar } as const]
      : []),
    { key: 'initial', labelId: 'imagen.inicial', image: { kind: 'initial' } },
    ...AVATAR_DRAWINGS.map(
      (drawing) =>
        ({
          key: drawing,
          labelId: DRAWING_NAMES[drawing],
          image: { kind: 'drawing', drawing },
        }) as const,
    ),
  ];
}

interface ChooseAvatarViewProps {
  /** Whose image it is, once the account is read. */
  person?: { readonly alias: string; readonly avatar: Image } | undefined;
  /** Why the account could not be read. */
  loadFailureId?: SaveFailureId | undefined;
  chosen: ChoiceKey | undefined;
  saving: boolean;
  failure: AvatarFailure | undefined;
  onChoose: (key: ChoiceKey) => void;
  onChoosePhoto: (file: File) => void;
  onSave: () => void;
}

/** «Tu imagen» (a2, a2b and a5 of M4): the initial, a drawing of ours or a photo. */
export function ChooseAvatarView({
  person,
  loadFailureId,
  chosen,
  saving,
  failure,
  onChoose,
  onChoosePhoto,
  onSave,
}: ChooseAvatarViewProps) {
  const id = useId();
  const file = useRef<HTMLInputElement>(null);
  if (person === undefined) {
    return (
      <FormPage titleId="imagen.titulo">
        {/* Always on the page, so that its live regions are there before the failure. */}
        <Status tone="error">
          {loadFailureId !== undefined && <FormattedMessage id={loadFailureId} />}
        </Status>
      </FormPage>
    );
  }
  const { alias, avatar } = person;
  const hasPhoto = avatar.kind === 'photo';
  const photoFailed = failure?.of === 'photo';
  const losesPhoto = hasPhoto && chosen !== 'photo';
  return (
    <FormPage titleId="imagen.titulo">
      <fieldset className={styles.group}>
        <legend className={styles.legend}>
          <FormattedMessage id="imagen.elige" />
        </legend>
        <div className={styles.options}>
          {optionsFor(avatar).map(({ key, labelId, image }) => (
            <label key={key} className={styles.option}>
              <input
                type="radio"
                name={id}
                value={key}
                checked={key === chosen}
                className={styles.radio}
                onChange={() => {
                  onChoose(key);
                }}
              />
              <Avatar alias={alias} avatar={image} large />
              <span>
                <FormattedMessage id={labelId} />
              </span>
              {key === chosen && (
                <span className={styles.mark}>
                  <Icon name="check" />
                </span>
              )}
            </label>
          ))}
        </div>
      </fieldset>
      <div className={styles.block}>
        <div className={photoFailed ? styles.message : undefined}>
          <Status tone="error" id={`${id}-error`}>
            {photoFailed && <Reason failure={failure} />}
          </Status>
        </div>
        <PhotoInput ref={file} onChoose={onChoosePhoto} />
        <Button
          variant="secondary"
          icon="image"
          labelId={hasPhoto ? 'imagen.foto.otra' : 'receta.form.foto.elegir'}
          inactive={saving}
          aria-describedby={[photoFailed && `${id}-error`, `${id}-help`].filter(Boolean).join(' ')}
          onClick={() => file.current?.click()}
        />
        <p id={`${id}-help`} className={styles.help}>
          <FormattedMessage id="receta.form.foto.ayuda" />
        </p>
      </div>
      <div className={styles.block}>
        {/* Always on the page, so that a screen reader says what goes in. */}
        <p role="status" className={losesPhoto ? styles.warning : styles.empty}>
          {losesPhoto && <FormattedMessage id="imagen.foto.se_borra" />}
        </p>
        <SaveButton failure={photoFailed ? undefined : failure} saving={saving} onSave={onSave} />
      </div>
    </FormPage>
  );
}

interface OwnPhotoViewProps {
  src: string;
  saving: boolean;
  failure: AvatarFailure | undefined;
  onChoosePhoto: (file: File) => void;
  /** The browser cannot open it. */
  onBroken: () => void;
  onSave: () => void;
}

/** «Tu foto» (a4, a4b and a4c of M4): the one just chosen, in a circle, as it will be seen. */
export function OwnPhotoView({
  src,
  saving,
  failure,
  onChoosePhoto,
  onBroken,
  onSave,
}: OwnPhotoViewProps) {
  const file = useRef<HTMLInputElement>(null);
  return (
    <FormPage titleId="imagen.foto" leadId="imagen.foto.quien">
      <div className={styles.own}>
        <img src={src} alt="" className={styles.photo} onError={onBroken} />
        <PhotoInput ref={file} onChoose={onChoosePhoto} />
        <LinkButton
          labelId="imagen.foto.otra"
          nameId="imagen.foto.otra"
          inactive={saving}
          onClick={() => file.current?.click()}
        />
      </div>
      <FormPageGroup>
        <div className={styles.block}>
          <div className={saving ? styles.message : undefined}>
            <Status tone="info">{saving && <FormattedMessage id="imagen.foto.subiendo" />}</Status>
          </div>
          <SaveButton failure={failure} saving={saving} onSave={onSave} />
        </div>
      </FormPageGroup>
    </FormPage>
  );
}

function Reason({ failure: { errorId, waitValues } }: { failure: AvatarFailure }) {
  return <FormattedMessage id={errorId} values={{ ...waitValues }} />;
}

/** «Guardar», with why it could not, above it. */
function SaveButton({
  failure,
  saving,
  onSave,
}: {
  failure: AvatarFailure | undefined;
  saving: boolean;
  onSave: () => void;
}) {
  return (
    <>
      <div className={failure === undefined ? undefined : styles.message}>
        <Status tone="error">{failure !== undefined && <Reason failure={failure} />}</Status>
      </div>
      <Button size="detail" labelId="imagen.guardar" inactive={saving} onClick={onSave} />
    </>
  );
}
