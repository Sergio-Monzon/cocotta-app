// The 19 own icons of G1, drawn by the brand team (E4) on Lucide's grid: 24 units, stroke 1.75,
// round ends, in the color of the text. They are brand assets, reserved like the name and the logo,
// and not covered by the MIT license of the code (D-ICON, README). The SVG files in `own/` are the
// copies of the brand guide, byte for byte, and a test checks each drawing here against its file.
//
// Each entry is what goes inside the `<svg>`. `Icon` writes the root, with the same grid, ends and
// color as the files, and its class gives the stroke of the files, 1.75, from G1's token
// `icon.stroke-width`. The only change is in the verified mark: each copy on a page gets its own
// mask id, as E4 asks for icons drawn inline more than once.
import { useId, type ReactElement } from 'react';

/**
 * The verified mark: a full disc with the check cut out of it. In a mask, white keeps and black
 * cuts, so these two values are the cut, not colors that anyone sees.
 */
function VerifiedMark() {
  const mask = useId();
  return (
    <>
      <defs>
        <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          <rect width="24" height="24" fill="#fff" stroke="none" />
          <path d="M7.75 12.25l2.75 2.75 5.75-6" fill="none" stroke="#000" strokeWidth="2.25" />
        </mask>
      </defs>
      <circle cx="12" cy="12" r="9.875" fill="currentColor" stroke="none" mask={`url(#${mask})`} />
    </>
  );
}

export const OWN_ICONS = {
  alergeno: () => (
    <>
      <path d="M12 3l7.79 4.5v9L12 21l-7.79-4.5v-9z" />
      <path d="M12 8v4.75M12 16.25h.01" />
    </>
  ),
  alternativa: () => <path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4" />,
  atras: () => <path d="M19 12H5M11 6l-6 6 6 6" />,
  'calor-1': () => (
    <>
      <path d="M6 20c-3.4-2.4 3.4-5.6 0-8s3.4-5.6 0-8" />
      <path d="M12 20c-3.4-2.4 3.4-5.6 0-8s3.4-5.6 0-8" strokeDasharray="0.01 3.32" />
      <path d="M18 20c-3.4-2.4 3.4-5.6 0-8s3.4-5.6 0-8" strokeDasharray="0.01 3.32" />
    </>
  ),
  'calor-2': () => (
    <>
      <path d="M6 20c-3.4-2.4 3.4-5.6 0-8s3.4-5.6 0-8" />
      <path d="M12 20c-3.4-2.4 3.4-5.6 0-8s3.4-5.6 0-8" />
      <path d="M18 20c-3.4-2.4 3.4-5.6 0-8s3.4-5.6 0-8" strokeDasharray="0.01 3.32" />
    </>
  ),
  'calor-3': () => (
    <>
      <path d="M6 20c-3.4-2.4 3.4-5.6 0-8s3.4-5.6 0-8" />
      <path d="M12 20c-3.4-2.4 3.4-5.6 0-8s3.4-5.6 0-8" />
      <path d="M18 20c-3.4-2.4 3.4-5.6 0-8s3.4-5.6 0-8" />
    </>
  ),
  cocinada: () => (
    <>
      <path d="M3.5 12.5h17c0 4.2-3.8 7-8.5 7s-8.5-2.8-8.5-7z" />
      <path d="M8.75 6.25 11 8.5l4.25-4.75" />
    </>
  ),
  'confianza-estimado': () => (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M7.5 10.25c1.5-1.25 3-1.25 4.5 0s3 1.25 4.5 0M7.5 14.25c1.5-1.25 3-1.25 4.5 0s3 1.25 4.5 0" />
    </>
  ),
  'confianza-no-verificado': () => (
    <>
      <circle cx="12" cy="12" r="9" strokeDasharray="1.6 4.055" transform="rotate(-90 12 12)" />
      <path d="M9.6 9.5a2.5 2.5 0 1 1 3.55 2.27c-.7.33-1.15.85-1.15 1.6v.4M12 16.6h.01" />
    </>
  ),
  'confianza-verificado': VerifiedMark,
  'dificultad-dificil': () => (
    <>
      <rect x="3.5" y="14" width="4" height="6" rx="1.5" fill="currentColor" />
      <rect x="10" y="9" width="4" height="11" rx="1.5" fill="currentColor" />
      <rect x="16.5" y="4" width="4" height="16" rx="1.5" fill="currentColor" />
    </>
  ),
  'dificultad-facil': () => (
    <>
      <rect x="3.5" y="14" width="4" height="6" rx="1.5" fill="currentColor" />
      <rect x="10" y="9" width="4" height="11" rx="1.5" />
      <rect x="16.5" y="4" width="4" height="16" rx="1.5" />
    </>
  ),
  'dificultad-media': () => (
    <>
      <rect x="3.5" y="14" width="4" height="6" rx="1.5" fill="currentColor" />
      <rect x="10" y="9" width="4" height="11" rx="1.5" fill="currentColor" />
      <rect x="16.5" y="4" width="4" height="16" rx="1.5" />
    </>
  ),
  ia: () => (
    <>
      <rect x="6" y="6" width="12" height="12" rx="2.5" />
      <rect x="9.75" y="9.75" width="4.5" height="4.5" rx="1" fill="currentColor" stroke="none" />
      <path d="M10 6V3.5M14 6V3.5M10 18v2.5M14 18v2.5M6 10H3.5M6 14H3.5M18 10h2.5M18 14h2.5" />
    </>
  ),
  microfono: () => (
    <>
      <rect x="9" y="2.75" width="6" height="11.5" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" />
    </>
  ),
  raciones: () => (
    <path d="M4 3v5a3 3 0 0 0 6 0V3M7 3v18M18.5 15V3a4.5 4.5 0 0 0-4.5 4.5V13c0 1.1.9 2 2 2h2.5Zm0 0v6" />
  ),
  siguiente: () => <path d="M5 12h14M13 6l6 6-6 6" />,
  temporizador: () => (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M10 2.5h4M12 2.5V6M17.6 7.9l1.8-1.8M12 13.5l3-3" />
    </>
  ),
  tiempo: () => (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
} satisfies Record<string, () => ReactElement>;

export type OwnIconName = keyof typeof OWN_ICONS;
