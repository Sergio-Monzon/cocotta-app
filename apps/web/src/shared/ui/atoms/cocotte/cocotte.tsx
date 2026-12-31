// The cocotte of the brand (BRD-1), reserved like the name and the logo, and not covered by the MIT license
// of the code (`TRADEMARKS.md`). The files in `poses/` are the copies of the brand guide, byte for byte, and
// a test checks each drawing here against its file. Its colors are its own, the same in every theme.
import styles from './cocotte.module.css';

const BURNER = (
  <g>
    <rect x="70" y="186" width="60" height="5.6" rx="2.8" fill="#8C7A6C" />
  </g>
);

const BODY = (
  <g>
    <path
      d="M 48 96 H 152 V 120.7 C 152 146.7 137.7 161 118.53 161 H 81.47 C 62.3 161 48 146.7 48 120.7 Z"
      fill="#B5452A"
    />
    <path
      d="M 152 105.1 V 120.7 C 152 146.7 137.7 161 118.53 161 H 111.7 C 129.9 155.8 142.9 141.5 143.55 120.7 C 143.88 113.55 146.8 107.7 152 105.1 Z"
      fill="#96381F"
    />
  </g>
);

const LID = (
  <>
    <path
      d="M 46.38 91.84 H 153.63 C 153.63 83.39 129.9 76.89 100 76.89 C 70.1 76.89 46.38 83.39 46.38 91.84 Z"
      fill="#B5452A"
    />
    <g>
      <path
        d="M 100 63.63 A 7.28 7.28 0 1 1 100 78.19 A 7.28 7.28 0 1 1 100 63.63 Z"
        fill="#8C331D"
      />
    </g>
  </>
);

/** Its handles at rest. */
const LEFT_HANDLE = (
  <path
    d="M 49.3 98.08 H 48 A 9.95 9.95 0 0 0 48 117.97 H 49.3 V 113.03 H 48 A 5 5 0 0 1 48 103.02 H 49.3 Z"
    fill="#B5452A"
  />
);
const RIGHT_HANDLE = (
  <path
    d="M 150.7 98.08 H 152 A 9.95 9.95 0 0 1 152 117.97 H 150.7 V 113.03 H 152 A 5 5 0 0 0 152 103.02 H 150.7 Z"
    fill="#B5452A"
  />
);

/** `pose-neutral` */
const AT_REST = (
  <g>
    <g>
      <g>
        <path
          d="M 84 186 C 76.32 186 76.8 179.7 82.8 173.12 Q 84 171.58 85.2 173.12 C 91.2 179.7 91.68 186 84 186 Z"
          fill="#DE6A2C"
        />
        <path
          d="M 84 186 C 79.78 186 80.04 182.35 83.34 178.53 Q 84 177.64 84.66 178.53 C 87.96 182.35 88.22 186 84 186 Z"
          fill="#F2B33D"
        />
      </g>
      <g>
        <path
          d="M 100.3 186 C 91.34 186 91.9 177.45 98.9 168.52 Q 100.3 166.43 101.7 168.52 C 108.7 177.45 109.26 186 100.3 186 Z"
          fill="#DE6A2C"
        />
        <path
          d="M 100.3 186 C 95.37 186 95.68 181.04 99.53 175.86 Q 100.3 174.65 101.07 175.86 C 104.92 181.04 105.23 186 100.3 186 Z"
          fill="#F2B33D"
        />
      </g>
      <g>
        <path
          d="M 116.6 186 C 108.92 186 109.4 179.7 115.4 173.12 Q 116.6 171.58 117.8 173.12 C 123.8 179.7 124.28 186 116.6 186 Z"
          fill="#DE6A2C"
        />
        <path
          d="M 116.6 186 C 112.38 186 112.64 182.35 115.94 178.53 Q 116.6 177.64 117.26 178.53 C 120.56 182.35 120.82 186 116.6 186 Z"
          fill="#F2B33D"
        />
      </g>
    </g>
    {BURNER}
    <g>
      <path
        d="M 119 74 C 123.5 68.28 115.7 63.08 121 58.4 S 126 51.12 123 48"
        fill="none"
        stroke="#AD9A8C"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
    <g>{LEFT_HANDLE}</g>
    <g>{RIGHT_HANDLE}</g>
    {BODY}
    <g>
      <g>
        <ellipse cx="86" cy="121" rx="4.8" ry="6.6" fill="#2B211C" />
        <circle cx="87.5" cy="118.6" r="1.6" fill="#FBF6EF" />
      </g>
      <g>
        <ellipse cx="114" cy="121" rx="4.8" ry="6.6" fill="#2B211C" />
        <circle cx="115.5" cy="118.6" r="1.6" fill="#FBF6EF" />
      </g>
      <g>
        <path
          d="M 94.5 133 Q 100 138 105.5 133"
          fill="none"
          stroke="#2B211C"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </g>
    <g>{LID}</g>
  </g>
);

/**
 * The cocotte at rest, as wide as the place that it is given. A decoration: what the screen says is always in its
 * text.
 */
export function Cocotte() {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" focusable="false" className={styles.cocotte}>
      {AT_REST}
    </svg>
  );
}
