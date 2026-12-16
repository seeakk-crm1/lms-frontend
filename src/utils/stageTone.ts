import { normalizeStageHexColor } from './leadStageColor';

/**
 * The colour a lead stage is shown in. It keeps the hue the workspace chose, so stages stay different, and brings
 * strength and depth close to the SEEAKK greens. The saved colour is not changed.
 */
export const stageTone = (color?: string | null): string => {
  const hex = normalizeStageHexColor(color || '');
  const [r, g, b] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const lightness = (max + min) / 2;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));

  let hue = 0;
  if (delta > 0) {
    if (max === r) hue = ((g - b) / delta) % 6;
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
  }

  const shownHue = Math.round((hue * 60 + 360) % 360);
  const shownSaturation = Math.round((saturation < 0.12 ? saturation : 0.44 + saturation * 0.16) * 100);
  const shownLightness = Math.round((0.36 + lightness * 0.2) * 100);
  return `hsl(${shownHue} ${shownSaturation}% ${shownLightness}%)`;
};

/** Stage pill of the Sheets grid, for its light and dark theme. The name is never in the stage colour, so it stays readable. */
export const stagePill = (color: string | null | undefined, isLight: boolean) => {
  const tone = stageTone(color || NO_STAGE_COLOR);
  return {
    backgroundColor: `color-mix(in srgb, ${tone} ${isLight ? '12%, white' : '28%, var(--color-slate-900)'})`,
    borderColor: `color-mix(in srgb, ${tone} ${isLight ? '35%, white' : '60%, var(--color-slate-900)'})`,
    color: isLight ? 'var(--color-slate-800)' : 'white',
  };
};

export const NO_STAGE_COLOR = '#475569';
