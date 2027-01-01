import React, { useEffect, useState } from 'react';
import SearchableSelect, { type Option } from '../SearchableSelect';
import useDashboardStore from '../../store/useDashboardStore';
import type { DashboardPeriodPreset, DashboardSummaryFilters } from '../../services/dashboard.api';

const CUSTOM = 'custom';
const OPTIONS: Option[] = [
  { value: 'today', label: 'Today' },
  { value: 'this_week', label: 'This week' },
  { value: 'this_month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: 'this_quarter', label: 'This quarter' },
  { value: CUSTOM, label: 'Custom' },
];

interface PeriodFilterProps {
  custom: boolean;
  onCustomChange: (custom: boolean) => void;
  onApply: (patch: Partial<DashboardSummaryFilters>) => void;
}

/** The server turns a preset into dates, in the workspace's time zone. Without a choice it is this month. */
const PeriodFilter: React.FC<PeriodFilterProps> = ({ custom, onCustomChange, onApply }) => {
  const { dateFrom = '', dateTo = '', period = 'this_month' } = useDashboardStore((state) => state.filters);
  const shown = useDashboardStore((state) => state.period);
  const [draft, setDraft] = useState({ dateFrom, dateTo });
  useEffect(() => setDraft({ dateFrom, dateTo }), [dateFrom, dateTo]);

  const isReversed = Boolean(draft.dateFrom && draft.dateTo && draft.dateFrom > draft.dateTo);

  const choose = (value: string) => {
    if (value === CUSTOM) {
      // Start from the dates on the screen
      onCustomChange(true);
      if (shown && !custom) onApply({ period: undefined, dateFrom: shown.from ?? undefined, dateTo: shown.to });
      return;
    }
    onCustomChange(false);
    onApply({
      period: value === 'this_month' ? undefined : (value as DashboardPeriodPreset),
      dateFrom: undefined,
      dateTo: undefined,
    });
  };

  const changeDate = (patch: Partial<typeof draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (next.dateFrom && next.dateTo && next.dateFrom > next.dateTo) return;
    onApply({ period: undefined, dateFrom: next.dateFrom || undefined, dateTo: next.dateTo || undefined });
  };

  return (
    <>
      <SearchableSelect
        name="dashboardPeriod"
        value={custom ? CUSTOM : period}
        options={OPTIONS}
        placeholder="Period"
        onChange={(event) => choose(event.target.value)}
      />
      {custom &&
        (['dateFrom', 'dateTo'] as const).map((field) => (
          <div key={field} className="min-w-0">
            <input
              type="date"
              value={draft[field]}
              onChange={(event) => changeDate({ [field]: event.target.value })}
              className="ui-input"
              aria-label={field === 'dateFrom' ? 'Dashboard date from' : 'Dashboard date to'}
              aria-invalid={isReversed}
            />
            {isReversed && field === 'dateTo' && (
              <p role="alert" className="mt-1 text-xs text-red-700">
                The end date is before the start date.
              </p>
            )}
          </div>
        ))}
    </>
  );
};

export default PeriodFilter;
