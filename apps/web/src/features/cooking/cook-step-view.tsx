import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { CookHeader } from './cook-header';
import { CookReadingBar } from './cook-reading-bar';
import styles from './cook.module.css';

/** With more steps than these, nobody can count their marks: the progress is one bar. */
const MANY_STEPS = 20;

interface CookStepViewProps {
  /** The title of the recipe, for the tab of the browser. */
  title: string;
  steps: readonly string[];
  /** The one on screen, counted from 0. */
  step: number;
  onStep: (step: number) => void;
  /** «Terminar», on the last one. */
  onEnd: () => void;
  onLeave: () => void;
  onAccessibility: (button: HTMLElement) => void;
}

/**
 * A step of a recipe, alone on the screen (G2 § 9 and u1 of M5). «Siguiente» and «Terminar» are the same
 * button, so the focus stays on it from the first step to the last.
 */
export function CookStepView({
  title,
  steps,
  step,
  onStep,
  onEnd,
  onLeave,
  onAccessibility,
}: CookStepViewProps) {
  const intl = useIntl();
  const id = useId();
  const screen = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const shown = useRef(step);
  const position = { paso: step + 1, total: steps.length };
  const first = step === 0;
  const last = step === steps.length - 1;

  useLayoutEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    window.scrollTo(0, 0);
    const heading = screen.current?.querySelector('h1');
    // «Atrás», which had the focus, is no longer there.
    if (first) heading?.focus({ preventScroll: true });
    // Safari gives no focus to a button that is pressed. With the title still in it, nobody would hear the step.
    else if (document.activeElement === heading) next.current?.focus({ preventScroll: true });
  }, [step, first]);

  const end = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    if (end.current === null) return;
    const observer = new IntersectionObserver(
      (entries) => {
        setMore(entries.at(-1)?.isIntersecting === false);
      },
      // A window with a zoom can be left a fraction of a pixel above the end.
      { rootMargin: '0px 0px 2px' },
    );
    observer.observe(end.current);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={screen} className={styles.screen}>
      <div className={styles.top}>
        <CookHeader onLeave={onLeave} onAccessibility={onAccessibility}>
          <ScreenTitle
            look="label"
            tabName={intl.formatMessage({ id: 'cocinar.pestana' }, { ...position, titulo: title })}
            describedBy={id}
          >
            <FormattedMessage id="cocinar.paso" values={position} />
          </ScreenTitle>
        </CookHeader>
        {/* The title says the same with words. */}
        <div aria-hidden="true" className={styles.progress}>
          {steps.length > MANY_STEPS ? (
            <>
              <span className={styles.current} style={{ flexGrow: step + 1 }} />
              {!last && <span style={{ flexGrow: steps.length - step - 1 }} />}
            </>
          ) : (
            steps.map((_, index) => (
              <span
                key={index}
                className={index === step ? styles.current : index < step ? styles.past : undefined}
              />
            ))
          )}
        </div>
      </div>
      <p id={id} className={styles.step}>
        {steps[step]}
      </p>
      {/* With a line on top while there is more of the step under it, so that nobody skips the rest. */}
      <div className={styles.navigation} data-more={more}>
        {/* On the first step its place stays, so that «Siguiente» never moves. */}
        <div className={styles.back} style={first ? { visibility: 'hidden' } : undefined}>
          <Button
            variant="secondary"
            size="cook"
            icon="atras"
            compactIcon
            labelId="cocinar.atras"
            onClick={() => {
              onStep(step - 1);
            }}
          />
        </div>
        <Button
          ref={next}
          size="cook"
          labelId="cocinar.siguiente"
          values={{ ultimo: last ? 'si' : 'no' }}
          {...(!last && { icon: 'siguiente', iconPosition: 'end' })}
          onClick={() => {
            if (last) onEnd();
            else onStep(step + 1);
          }}
        />
      </div>
      <div ref={end} />
      <CookReadingBar />
    </div>
  );
}
