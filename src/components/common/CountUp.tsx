import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../utils/reducedMotion';

const DURATION_MS = 800;

/** Splits a formatted figure such as "₹9,80,000" so that smaller amounts can be written in the same format. */
export const parseFigure = (text: string): ((share: number) => string) | null => {
  const match = text.match(/^(\D*)(\d(?:[\d.,  ]*\d)?)(\D*)$/);
  if (!match) return null;
  const [, prefix, figure, suffix] = match;

  for (const locale of suffix.includes('€') ? ['de-DE'] : ['en-IN', 'en-US']) {
    const decimalMark = locale === 'de-DE' ? ',' : '.';
    const [whole, fraction = ''] = figure.split(decimalMark);
    const amount = Number(`${whole.replace(/\D/g, '')}.${fraction || '0'}`);
    const formatter = new Intl.NumberFormat(locale, {
      minimumFractionDigits: fraction.length,
      maximumFractionDigits: fraction.length,
    });
    // Only a format that writes the real figure exactly may be used for the steps before it.
    if (amount > 0 && formatter.format(amount) === figure) {
      return (share) => `${prefix}${formatter.format(amount * share)}${suffix}`;
    }
  }
  return null;
};

interface CountUpProps {
  value: string | number;
  /** The figure counts when this changes; null while the data is loading. Other changes of the value show at once. */
  runKey?: string | null;
}

/** A summary figure that counts up from 0. It ends on the given text itself, which screen readers get from the start. */
const CountUp: React.FC<CountUpProps> = ({ value, runKey = 'mount' }) => {
  const text = String(value ?? '');
  const writeFigure = useMemo(() => parseFigure(text), [text]);
  const run = useRef<{ key: string | null; startedAt: number }>({ key: null, startedAt: -Infinity });
  const [shown, setShown] = useState<string | null>(null);

  useLayoutEffect(() => {
    if (runKey !== null && run.current.key !== runKey) {
      run.current = { key: runKey, startedAt: performance.now() };
    }
    const { startedAt } = run.current;
    const finish = () => setShown(null);
    const remaining = startedAt + DURATION_MS - performance.now();
    if (!writeFigure || remaining <= 0 || prefersReducedMotion()) {
      finish();
      return undefined;
    }

    let frame = 0;
    const step = () => {
      const progress = Math.min(1, Math.max(0, (performance.now() - startedAt) / DURATION_MS));
      if (progress >= 1) {
        finish();
        return;
      }
      setShown(writeFigure(1 - (1 - progress) ** 3));
      frame = requestAnimationFrame(step);
    };
    step();
    // Browsers pause frames in a hidden tab; the real figure must appear all the same.
    const timer = window.setTimeout(finish, remaining + 100);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [runKey, writeFigure]);

  if (shown === null) return <>{text}</>;
  return (
    <>
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{text}</span>
    </>
  );
};

export default CountUp;
