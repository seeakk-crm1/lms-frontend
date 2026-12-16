import React from 'react';
import CountUp from './CountUp';

interface KpiTileProps {
  icon?: React.ReactNode;
  label: string;
  value: string | number;
  /** Starts the count-up (see CountUp); null while loading. */
  runKey?: string | null;
  /** False for salary and payment amounts: they never move. */
  countUp?: boolean;
  /** Short text or chip at the end of the tile. */
  hint?: React.ReactNode;
  /** Colour of the figure when it carries a meaning. */
  valueClassName?: string;
  className?: string;
}

/** One figure of a summary row. The row itself is <dl className="ui-stats …">. */
const KpiTile: React.FC<KpiTileProps> = ({
  icon,
  label,
  value,
  runKey,
  countUp = true,
  hint,
  valueClassName = 'text-ink',
  className = '',
}) => (
  <div className={`ui-stat max-sm:flex-row max-sm:items-center ${className}`}>
    {icon ? (
      <span className="ui-kpi-icon" aria-hidden="true">
        {icon}
      </span>
    ) : null}
    <div className="flex min-w-0 flex-1 flex-col-reverse">
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className={`truncate text-2xl leading-7 font-bold tabular-nums ${valueClassName}`} title={String(value)}>
        {countUp ? <CountUp value={value} runKey={runKey} /> : value}
      </dd>
    </div>
    {hint ? <div className="shrink-0 text-xs text-ink-faint max-sm:hidden">{hint}</div> : null}
  </div>
);

export default KpiTile;
