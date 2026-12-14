import React, { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { History, X } from 'lucide-react';
import { format } from 'date-fns';
import { FieldEditHistory, FieldEditSummary } from './useLeadFieldEdits';
import DialogFrame from '../../../components/common/DialogFrame';

interface Props {
  summary?: FieldEditSummary;
  histories?: FieldEditHistory[];
  fieldName: string;
}

export const FieldEditBadge: React.FC<Props> = ({ summary, histories = [], fieldName }) => {
  const [showModal, setShowModal] = useState(false);

  if (!summary || summary.editCount === 0) return null;

  const latestHistory = histories[0];

  return (
    <>
      <div
        className="group relative inline-flex items-center gap-1 ml-2 px-1.5 py-0.5 rounded-md bg-red-100 text-red-700 text-xs font-medium cursor-pointer hover:bg-red-200 transition-colors"
        onClick={() => setShowModal(true)}
      >
        <div className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
        Edited ({summary.editCount})

        {/* Tooltip */}
        {latestHistory && (
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-3 bg-gray-900 text-white text-xs rounded-control shadow-float opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-colors z-50 pointer-events-none">
            <div className="font-semibold mb-1 text-red-300">Latest Edit ({format(new Date(latestHistory.changedAt), 'PPp')})</div>
            <div className="text-ink-faint truncate"><span className="text-ink-faint">By:</span> {latestHistory.changedBy.name}</div>
            <div className="mt-1 grid grid-cols-2 gap-2 bg-gray-800 p-2 rounded-control">
              <div>
                <span className="block text-xs text-ink-faint">Old</span>
                <span className="truncate block font-medium">{latestHistory.oldValue || '—'}</span>
              </div>
              <div>
                <span className="block text-xs text-ink-faint">New</span>
                <span className="truncate block font-medium text-emerald-700">{latestHistory.newValue || '—'}</span>
              </div>
            </div>
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-gray-900 rotate-45" />
          </div>
        )}
      </div>

      <AnimatePresence>
        {showModal && (
          <DialogFrame
            labelledBy="field-edit-badge-title"
            className="max-w-2xl overflow-hidden flex flex-col sm:max-h-[85vh]"
          >
            <div className="px-6 py-4 border-b border-line flex items-center justify-between bg-accent-faint">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-control bg-red-50 flex items-center justify-center text-red-700">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="field-edit-badge-title" className="text-lg font-medium text-ink">{fieldName} Edit History</h3>
                  <p className="text-xs text-ink-faint font-medium">Total {summary.editCount} edits</p>
                </div>
              </div>
              <button aria-label="Close"
                onClick={() => setShowModal(false)}
                className="ui-icon-btn h-8 w-8"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {histories.map((history, idx) => (
                <div key={history.id} className="relative pl-6 pb-6 last:pb-0">
                  {/* Timeline line */}
                  {idx !== histories.length - 1 && (
                    <div className="absolute left-2 top-6 bottom-0 w-px bg-gray-200" />
                  )}

                  {/* Timeline dot */}
                  <div className="absolute left-0 top-1.5 w-4 h-4 rounded-full border-4 border-white bg-red-400" />

                  <div className="bg-canvas rounded-control p-4 border border-line">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-ink">{history.changedBy.name}</span>
                        <span className="text-xs text-ink-faint bg-white px-2 py-0.5 rounded-full border border-line">
                          Edit #{history.editNumber}
                        </span>
                      </div>
                      <span className="text-xs text-ink-faint">
                        {format(new Date(history.changedAt), 'MMM d, yyyy h:mm a')}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white p-3 rounded-control border border-line border-dashed">
                        <span className="text-xs text-ink-faint block mb-1">Previous Value</span>
                        <span className="text-sm text-ink-soft break-words">{history.oldValue || <span className="text-ink-faint italic">Empty</span>}</span>
                      </div>
                      <div className="bg-canvas p-3 rounded-control border border-accent/30">
                        <span className="text-xs font-medium text-emerald-700 block mb-1">New Value</span>
                        <span className="text-sm font-medium text-emerald-800 break-words">{history.newValue || <span className="text-emerald-700 italic">Empty</span>}</span>
                      </div>
                    </div>

                    {history.reason && (
                      <div className="mt-3 text-xs text-ink-faint flex items-start gap-1">
                        <span className="font-medium text-gray-700">Reason:</span> {history.reason}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </DialogFrame>
        )}
      </AnimatePresence>
    </>
  );
};
