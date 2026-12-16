import React from 'react';

interface StageChipProps {
  name?: string | null;
  color?: string | null;
  className?: string;
}

/** A lead stage: its colour as a dot and its name in dark text, so every workspace colour stays readable. */
const StageChip: React.FC<StageChipProps> = ({ name, color, className = '' }) => (
  <span className={`inline-flex max-w-full items-center gap-1.5 align-middle text-sm text-ink ${className}`}>
    <span
      className="h-2 w-2 shrink-0 rounded-full bg-gray-400"
      style={color ? { backgroundColor: color } : undefined}
      aria-hidden="true"
    />
    <span className="truncate">{name || 'No stage'}</span>
  </span>
);

export default StageChip;
