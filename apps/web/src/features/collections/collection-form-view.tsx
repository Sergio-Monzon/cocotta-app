import type { CollectionResponse } from '@cocotta/contracts';
import { COLLECTION_LIMITS, parseCollection, type CollectionFields } from '@cocotta/domain';
import { useId, useRef, useState, type SubmitEvent } from 'react';
import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { LinkButton } from '../../shared/ui/atoms/link-button/link-button';
import { Dialog } from '../../shared/ui/molecules/dialog/dialog';
import { RadioGroup } from '../../shared/ui/molecules/radio-group/radio-group';
import { Status } from '../../shared/ui/molecules/status/status';
import { TextArea } from '../../shared/ui/molecules/text-area/text-area';
import { TextField } from '../../shared/ui/molecules/text-field/text-field';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import { FailureMessage } from './collection-message';
import { Picture } from './collection-row';
import type { CollectionFailure } from './collections';
import styles from './collections.module.css';
import { CoverSheet, type Cover, type Covers } from './cover-sheet';

/** Why the last thing that the form asked for was not done, which goes above its button. */
export type FormFailure = CollectionFailure & { readonly action: 'save' | 'delete' };

interface CollectionFormViewProps {
  /** The collection to change; without one, the form creates one. */
  editing?: CollectionResponse;
  /** The recipes that can represent it, the one that does it now first. Only of one that is being changed. */
  covers?: Covers;
  /** While it saves or deletes: its buttons do nothing. */
  working: boolean;
  failure?: FormFailure | undefined;
  /** What the person wrote, as the domain keeps it, and the recipe that represents it if they chose one. */
  onSubmit: (fields: CollectionFields, cover?: string) => void;
  /** Only of one that is being changed. */
  onDelete?: () => void;
}

/**
 * The form of a collection (c3 and c8 of M4), and the dialog that deletes it (c9). Who sees it is never
 * chosen in advance but as the one that shows nothing to anyone, «Privada».
 */
export function CollectionFormView({
  editing,
  covers,
  working,
  failure,
  onSubmit,
  onDelete,
}: CollectionFormViewProps) {
  const [name, setName] = useState(editing?.name ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [who, setWho] = useState<'private' | 'public'>(editing?.public ? 'public' : 'private');
  // Apart from the one that it had, which nobody may have chosen.
  const [chosen, setChosen] = useState<Cover>();
  const [unnamed, setUnnamed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const hidden =
    who === 'public'
      ? (editing?.recipes.filter(({ recipe }) => recipe?.own && !recipe.published).length ?? 0)
      : 0;

  function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    const result = parseCollection({ name, description, public: who === 'public' });
    if (result.ok) {
      onSubmit(result.collection, chosen?.id);
      return;
    }
    // The fields take no more than the domain, so only the name can be wrong.
    setUnnamed(true);
    form.current?.querySelector('input')?.focus();
  }

  return (
    <>
      <form ref={form} noValidate onSubmit={send}>
        <FormPage titleId={editing === undefined ? 'coleccion.nueva' : 'coleccion.editar'}>
          <FormPageGroup>
            <TextField
              labelId="coleccion.nombre"
              value={name}
              onChange={(text) => {
                setName(text);
                setUnnamed(false);
              }}
              maxLength={COLLECTION_LIMITS.name}
              {...(unnamed ? { errorId: 'coleccion.error.nombre' as const } : {})}
            />
            <TextArea
              labelId="coleccion.descripcion"
              value={description}
              onChange={setDescription}
              maxLength={COLLECTION_LIMITS.description}
            />
            <RadioGroup
              legendId="coleccion.quien"
              options={[
                {
                  value: 'private',
                  labelId: 'coleccion.quien.privada',
                  helpId: 'coleccion.quien.privada.ayuda',
                },
                {
                  value: 'public',
                  labelId: 'coleccion.quien.publica',
                  helpId: 'coleccion.quien.publica.ayuda',
                },
              ]}
              value={who}
              onChange={setWho}
            />
            {who === 'public' && covers !== undefined && (
              <CoverField covers={covers} chosen={chosen} onChoose={setChosen} />
            )}
          </FormPageGroup>
          <FormPageGroup>
            <div className={styles.send}>
              {/* Always on the page, so that its live regions are there before the first message. */}
              <div className={hidden === 0 ? undefined : styles.message}>
                <Status tone="info">
                  {hidden > 0 && (
                    <FormattedMessage id="coleccion.privadas_dentro" values={{ n: hidden }} />
                  )}
                </Status>
              </div>
              <Failure of="save" failure={failure} />
              <Button
                type="submit"
                size="detail"
                labelId={editing === undefined ? 'coleccion.crear' : 'coleccion.cambiar'}
                inactive={working}
              />
            </div>
          </FormPageGroup>
          {editing !== undefined && (
            <FormPageGroup>
              <hr className={styles.rule} />
              <div className={styles.send}>
                <Failure of="delete" failure={failure} />
                <Button
                  variant="neutral"
                  labelId="coleccion.borrar"
                  inactive={working}
                  onClick={() => {
                    setConfirming(true);
                  }}
                />
              </div>
            </FormPageGroup>
          )}
        </FormPage>
      </form>
      {editing !== undefined && (
        <Dialog
          open={confirming}
          titleId="receta.borrar.titulo"
          titleValues={{ titulo: editing.name }}
          cancelId="receta.borrar.conservar"
          onCancel={() => {
            setConfirming(false);
          }}
          confirmId="coleccion.borrar"
          confirmVariant="serious"
          onConfirm={() => {
            setConfirming(false);
            onDelete?.();
          }}
          stacked
        >
          <FormattedMessage id="coleccion.borrar.texto" />
        </Dialog>
      )}
    </>
  );
}

interface CoverFieldProps {
  covers: Covers;
  chosen: Cover | undefined;
  onChoose: (cover: Cover) => void;
}

/** The recipe whose photo represents the collection (T7i), when there is another one to change it for. */
function CoverField({ covers, chosen, onChoose }: CoverFieldProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [times, setTimes] = useState(0);
  const current = chosen ?? covers.recipes[0];
  if (current === undefined || covers.recipes.length < 2) return null;
  const close = () => {
    setOpen(false);
  };
  return (
    <>
      <div role="group" aria-labelledby={`${id}-label`} className={styles.cover}>
        <span id={`${id}-label`} className={styles.label}>
          <FormattedMessage id="coleccion.foto" />
        </span>
        <div className={styles.about}>
          <Picture photo={current.photo} />
          <div className={styles.coverText}>
            <span id={`${id}-title`} className={styles.coverTitle}>
              {current.title}
            </span>
            <LinkButton
              labelId="coleccion.foto.cambiar"
              nameId="coleccion.a11y.foto.cambiar"
              aria-describedby={`${id}-title`}
              onClick={() => {
                setTimes(times + 1);
                setOpen(true);
              }}
            />
          </div>
        </div>
      </div>
      <CoverSheet
        key={times}
        open={open}
        covers={covers}
        current={current}
        onChoose={(cover) => {
          if (cover.id !== current.id) onChoose(cover);
          close();
        }}
        onClose={close}
      />
    </>
  );
}

function Failure({ of, failure }: { of: FormFailure['action']; failure: FormFailure | undefined }) {
  const shown = failure?.action === of ? failure : undefined;
  return (
    <div className={shown === undefined ? undefined : styles.message}>
      <Status tone="error">{shown !== undefined && <FailureMessage failure={shown} />}</Status>
    </div>
  );
}
