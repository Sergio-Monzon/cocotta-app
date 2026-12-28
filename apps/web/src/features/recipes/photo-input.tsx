import type { Ref } from 'react';

import { PHOTO_TYPES } from './photo-file';

interface PhotoInputProps {
  /** For the button that opens it. */
  ref: Ref<HTMLInputElement>;
  onChoose: (file: File) => void;
}

/**
 * The browser's own field for a photo. It has a text that the catalog does not write, so a button opens
 * it, and the field stays out of sight and of the way.
 */
export function PhotoInput({ ref, onChoose }: PhotoInputProps) {
  return (
    <input
      ref={ref}
      type="file"
      accept={PHOTO_TYPES.join(',')}
      hidden
      onChange={(event) => {
        const chosen = event.target.files?.[0];
        // So that choosing the same file again, after an error, is a change too.
        event.target.value = '';
        if (chosen !== undefined) onChoose(chosen);
      }}
    />
  );
}
