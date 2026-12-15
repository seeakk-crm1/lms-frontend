import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import type { LeadDynamicOption } from './types';

interface Props {
  options: LeadDynamicOption[];
  rowErrors: Record<number, string>;
  canDelete: boolean;
  onAddOption: () => void;
  onRemoveOption: (index: number) => void;
  onChangeOption: (index: number, patch: Partial<LeadDynamicOption>) => void;
}

const OptionBuilder: React.FC<Props> = ({
  options,
  rowErrors,
  canDelete,
  onAddOption,
  onRemoveOption,
  onChangeOption,
}) => {
  return (
    <div className="rounded-surface border border-line bg-canvas p-4 md:p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-ink">Options Builder</h4>
          <p className="text-xs text-ink-faint font-medium mt-0.5">
            Add non-empty unique options for selectable fields.
          </p>
        </div>
        <motion.button
          type="button"
          onClick={onAddOption}
          className="ui-btn ui-btn-primary w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" />
          Add Option
        </motion.button>
      </div>

      <AnimatePresence initial={false}>
        {options.map((option, index) => (
          <motion.div
            key={`opt-${index}`}
            layout
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 8 }}
            className={`rounded-control border p-3 bg-white grid grid-cols-1 md:grid-cols-12 gap-3 items-end ${
              rowErrors[index] ? 'border-red-200' : 'border-line'
            }`}
          >
            <div className="md:col-span-7">
              <label className="ui-label">Value Name</label>
              <input
                value={option.value}
                onChange={(event) => onChangeOption(index, { value: event.target.value })}
                placeholder="Option value"
                className={`ui-input mt-1 ${
                  rowErrors[index] ? 'border-red-200' : 'border-line'
                }`}
              />
            </div>

            <div className="md:col-span-4">
              <label className="ui-label">Sort Order</label>
              <input
                type="number"
                min={1}
                value={option.sortOrder}
                onChange={(event) =>
                  onChangeOption(index, { sortOrder: Math.max(1, Number(event.target.value) || 1) })
                }
                className="ui-input mt-1"
              />
            </div>

            <div className="md:col-span-1 md:justify-self-end">
              <button
                type="button"
                onClick={() => onRemoveOption(index)}
                disabled={!canDelete}
                className={`w-full md:w-10 md:h-10 rounded-control inline-flex items-center justify-center transition-colors ${
                  canDelete
                    ? 'bg-red-50 text-red-700 hover:bg-red-100'
                    : 'bg-gray-100 text-gray-500 cursor-not-allowed'
                }`}
                title={canDelete ? 'Delete option' : 'At least one option is required'}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {rowErrors[index] ? (
              <div className="md:col-span-12 inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{rowErrors[index]}</span>
              </div>
            ) : null}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

export default React.memo(OptionBuilder);
