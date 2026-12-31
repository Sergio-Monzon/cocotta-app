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

/** Its handles at rest, which it raises to celebrate. */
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

/** `pose-celebrar`, the pose in which its movement ends. */
const CELEBRATING = (
  <g>
    <g>
      <g className={styles.flame}>
        <path
          d="M 84 186 C 75.04 186 75.6 176.55 82.6 166.68 Q 84 164.37 85.4 166.68 C 92.4 176.55 92.96 186 84 186 Z"
          fill="#DE6A2C"
        />
        <path
          d="M 84 186 C 79.07 186 79.38 180.52 83.23 174.79 Q 84 173.45 84.77 174.79 C 88.62 180.52 88.93 186 84 186 Z"
          fill="#F2B33D"
        />
      </g>
      <g className={styles.flame}>
        <path
          d="M 100.3 186 C 90.06 186 90.7 173.85 98.7 161.16 Q 100.3 158.19 101.9 161.16 C 109.9 173.85 110.54 186 100.3 186 Z"
          fill="#DE6A2C"
        />
        <path
          d="M 100.3 186 C 94.67 186 95.02 178.95 99.42 171.59 Q 100.3 169.87 101.18 171.59 C 105.58 178.95 105.93 186 100.3 186 Z"
          fill="#F2B33D"
        />
      </g>
      <g className={styles.flame}>
        <path
          d="M 116.6 186 C 107.64 186 108.2 176.55 115.2 166.68 Q 116.6 164.37 118 166.68 C 125 176.55 125.56 186 116.6 186 Z"
          fill="#DE6A2C"
        />
        <path
          d="M 116.6 186 C 111.67 186 111.98 180.52 115.83 174.79 Q 116.6 173.45 117.37 174.79 C 121.22 180.52 121.53 186 116.6 186 Z"
          fill="#F2B33D"
        />
      </g>
    </g>
    {BURNER}
    <g>
      <path
        className={styles.steamOne}
        d="M 70 90 C 74.5 80.76 61.3 72.36 63 64.8 S 61.7 53.04 56 48"
        fill="none"
        stroke="#AD9A8C"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        className={styles.steamTwo}
        d="M 113 88 C 118 70.84 109.2 55.24 115 41.2 S 120.4 19.36 117 10"
        fill="none"
        stroke="#AD9A8C"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        className={styles.steamThree}
        d="M 133 90 C 137.5 81.2 132.7 73.2 140 66 S 148.5 54.8 147 50"
        fill="none"
        stroke="#AD9A8C"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
    <g data-only-moving className={styles.resting}>
      {LEFT_HANDLE}
      {RIGHT_HANDLE}
    </g>
    <g className={styles.leftHandle}>
      <path
        d="M 49 110 C 38 108 33 95 35 78"
        fill="none"
        stroke="#B5452A"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="35" cy="76" r="5.6" fill="#B5452A" />
    </g>
    <g className={styles.rightHandle}>
      <path
        d="M 151 110 C 162 108 167 95 165 78"
        fill="none"
        stroke="#B5452A"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="165" cy="76" r="5.6" fill="#B5452A" />
    </g>
    {BODY}
    <g>
      <g>
        <path
          d="M 81 123.5 Q 86 115 91 123.5"
          fill="none"
          stroke="#2B211C"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <g>
        <path
          d="M 109 123.5 Q 114 115 119 123.5"
          fill="none"
          stroke="#2B211C"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <g>
        <path d="M 91 130.5 Q 100 147.5 109 130.5 Z" fill="#2B211C" />
        <ellipse cx="100" cy="135.6" rx="3.8" ry="2" fill="#F0896A" />
      </g>
    </g>
    <g className={styles.lid} transform="translate(0 -26) rotate(-7 100 85)">
      {LID}
    </g>
  </g>
);

interface CocotteProps {
  /**
   * It celebrates that somebody cooked: `full` at the end of «Cocinar ahora», `brief` on the page of the
   * recipe (S7 of M5). It moves once, and stays in its pose. Without it, it is at rest.
   */
  celebrates?: 'full' | 'brief' | undefined;
}

/**
 * The cocotte, as wide as the place that it is given. A decoration: what the screen says is always in its
 * text.
 */
export function Cocotte({ celebrates }: CocotteProps) {
  return (
    <svg
      viewBox="0 0 200 200"
      aria-hidden="true"
      focusable="false"
      className={[styles.cocotte, celebrates && styles[celebrates]].filter(Boolean).join(' ')}
    >
      {celebrates === undefined ? AT_REST : CELEBRATING}
    </svg>
  );
}
