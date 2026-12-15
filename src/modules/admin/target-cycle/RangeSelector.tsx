import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Trash2 } from 'lucide-react';
import type { TargetCycleRange } from './types';

interface Props {
  index: number;
  range: TargetCycleRange;
  canDelete: boolean;
  rowError?: string;
  onChange: (index: number, patch: Partial<TargetCycleRange>) => void;
  onDelete: (index: number) => void;
}

const dayOptions = Array.from({ length: 31 }, (_, idx) => idx + 1);

const RangeSelector: React.FC<Props> = ({ index, range, canDelete, rowError, onChange, onDelete }) => {
  const selectedDays = useMemo(() => Math.max(0, range.endDay - range.startDay + 1), [range.endDay, range.startDay]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={`rounded-surface border p-3 md:p-4 bg-white transition-colors ${
        rowError ? 'border-red-200' : 'border-line'
      }`}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-1 md:col-span-4">
          <label className="ui-label">Start Date</label>
          <select
            value={range.startDay}
            onChange={(event) => onChange(index, { startDay: Number(event.target.value) })}
            className="ui-input mt-1"
          >
            {dayOptions.map((day) => (
              <option key={`start-${index}-${day}`} value={day}>
                {day}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-1 md:col-span-4">
          <label className="ui-label">End Date</label>
          <select
            value={range.endDay}
            onChange={(event) => onChange(index, { endDay: Number(event.target.value) })}
            className="ui-input mt-1"
          >
            {dayOptions.map((day) => (
              <option key={`end-${index}-${day}`} value={day}>
                {day}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-1 md:col-span-3">
          <label className="ui-label">Selected Days</label>
          <div className="mt-1 px-3 py-2.5 rounded-control border border-line bg-canvas text-sm font-medium text-gray-700">
            {selectedDays}
          </div>
        </div>

        <div className="sm:col-span-1 md:col-span-1 md:justify-self-end">
          <button
            type="button"
            onClick={() => onDelete(index)}
            disabled={!canDelete}
            className={`w-full sm:h-[42px] md:w-10 md:h-10 rounded-control inline-flex items-center justify-center transition-colors ${
              canDelete
                ? 'bg-red-50 text-red-700 hover:bg-red-100'
                : 'bg-gray-100 text-gray-500 cursor-not-allowed'
            }`}
            title={canDelete ? 'Delete range' : 'At least one range is required'}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {rowError ? (
        <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-red-700" title={rowError}>
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>{rowError}</span>
        </div>
      ) : null}
    </motion.div>
  );
};

export default React.memo(RangeSelector);
