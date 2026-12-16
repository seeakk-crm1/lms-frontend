import React from 'react';
import { format } from 'date-fns';
import type { FollowupDetailReportItem } from '../../shared/followupReport.types';

interface FollowupDetailCardProps {
  followup: FollowupDetailReportItem;
}

const FollowupDetailCard: React.FC<FollowupDetailCardProps> = ({ followup }) => {
  return (
    <article className="ui-surface p-3.5 sm:p-4 print:break-inside-avoid space-y-3">
      {/* Header and key fields */}
      <div className="border-b border-line pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h4 className="text-xs sm:text-sm font-semibold text-ink">{followup.leadName}</h4>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
              followup.status.toUpperCase() === 'COMPLETED'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : followup.status.toUpperCase() === 'OVERDUE'
                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                : 'bg-gray-100 text-gray-700 border border-line'
            }`}
          >
            <span className="ui-code">{followup.status.toLowerCase()}</span>
          </span>
        </div>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div>
            <dt className="text-xs font-semibold text-ink-faint">Lead ID</dt>
            <dd className="font-mono text-gray-600 truncate mt-0.5">{followup.leadId}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-ink-faint">Assigned User</dt>
            <dd className="font-semibold text-gray-800 truncate mt-0.5">{followup.assignedUser}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-ink-faint">Followup Type</dt>
            <dd className="font-semibold text-gray-800 truncate mt-0.5"><span className="ui-code">{followup.followupType}</span></dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-ink-faint">Scheduled</dt>
            <dd className="font-semibold text-gray-800 truncate mt-0.5">{followup.scheduledDate}</dd>
          </div>
        </dl>
      </div>

      {followup.notes.length > 0 && (
        <section className="space-y-2 border-b border-line pb-3">
          <h5 className="text-xs font-semibold text-purple-700">Followup Notes</h5>
          <div className="space-y-1.5">
            {followup.notes.map((note) => (
              <div key={`${followup.id}-note-${note.noteNumber}`} className="rounded-control bg-gray-50/80 p-2.5 text-xs border border-line">
                <div className="flex items-center justify-between text-xs text-ink-faint mb-1">
                  <span className="font-medium text-ink-faint">Note #{note.noteNumber} by {note.addedBy}</span>
                  <span>{note.date} {note.time}</span>
                </div>
                <p className="whitespace-pre-wrap text-gray-700 font-medium leading-relaxed">{note.note}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {followup.completion && (
        <section className="space-y-1.5 border-b border-line pb-3">
          <h5 className="text-xs font-semibold text-emerald-700">Completion Summary</h5>
          <div className="rounded-control bg-emerald-50/60 p-2.5 text-xs text-gray-800 border border-emerald-100/80">
            <p className="text-xs font-medium text-emerald-800">
              Completed by <span className="font-semibold">{followup.completion.completedBy}</span> on{' '}
              {format(new Date(followup.completion.completedAt), 'dd MMM yyyy, hh:mm a')}
            </p>
            <p className="mt-1 whitespace-pre-wrap font-medium text-gray-800">{followup.completion.note || 'No completion note provided.'}</p>
          </div>
        </section>
      )}

      {followup.extensions.length > 0 && (
        <section className="space-y-1.5">
          <h5 className="text-xs font-semibold text-amber-700">Extension History</h5>
          <div className="space-y-1.5">
            {followup.extensions.map((ext, index) => (
              <div key={`${followup.id}-ext-${index}`} className="rounded-control bg-amber-50/50 p-2 text-xs text-gray-800 border border-amber-100/80">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-900">
                  <span>Extended by {ext.extendedBy}:</span>
                  <span>{ext.originalDate} → {ext.extendedTo}</span>
                </div>
                {ext.reason && <p className="text-xs text-gray-600 mt-0.5">Reason: {ext.reason}</p>}
                {ext.description && <p className="text-xs text-gray-600 mt-0.5">{ext.description}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
    </article>
  );
};

export default FollowupDetailCard;
