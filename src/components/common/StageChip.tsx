import React from 'react';
import { stageTone } from '../../utils/stageTone';

interface StageChipProps {
  name?: string | null;
  color?: string | null;
  className?: string;
}

/** A lead stage: its colour as a dot and its name in dark text, so every workspace colour stays readable. */
const StageChip: React.FC<StageChipProps> = ({ name, color, className = '' }) => (
  <span className={`inline-flex max-w-full items-center gap-1.5 align-middle text-sm text-ink ${className}`}>
    <span
      className="h-2.5 w-2.5 shrink-0 rounded-full bg-gray-400 shadow-[inset_0_1px_1px_rgb(255_255_255/0.5)]"
      style={color ? { backgroundColor: stageTone(color) } : undefined}
      aria-hidden="true"
    />
    <span className="truncate">{name || 'No stage'}</span>
  </span>
);

export default StageChip;
