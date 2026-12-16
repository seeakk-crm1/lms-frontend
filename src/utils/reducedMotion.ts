import { MotionGlobalConfig } from 'framer-motion';

const query = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : undefined;

export const prefersReducedMotion = (): boolean => Boolean(query?.matches);

/** Makes framer-motion jump to the end state while the system asks for less motion. CSS is handled in index.css. */
export const followReducedMotionSetting = (): void => {
  const apply = () => {
    MotionGlobalConfig.skipAnimations = prefersReducedMotion();
  };
  apply();
  query?.addEventListener?.('change', apply);
};
