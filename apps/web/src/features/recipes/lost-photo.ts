import { useState } from 'react';

/**
 * Whether the photo of a row or of a card could not be shown, which has to be said after its title. By
 * its address, so that a new link is tried again.
 */
export function useLostPhoto(src: string | null): { lost: boolean; onBroken: () => void } {
  const [broken, setBroken] = useState<string | null>(null);
  return {
    lost: src !== null && src === broken,
    onBroken: () => {
      setBroken(src);
    },
  };
}
