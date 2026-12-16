import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock } from 'lucide-react';
import { format } from 'date-fns';
import { fetchFollowupsDetailReport, SummaryFilters } from '../../../../services/summaryReports.api';
import type { FollowupDetailReportItem } from '../../shared/followupReport.types';

interface FollowupExtensionsSectionProps {
  filters: SummaryFilters;
}

const FollowupExtensionsSection: React.FC<FollowupExtensionsSectionProps> = ({ filters }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['summary-followups-detail', filters],
    queryFn: () => fetchFollowupsDetailReport(filters),
  });

  if (isLoading) return <div className="h-32 animate-pulse rounded-control bg-gray-100/80 border border-line" />;
  const items = ((data?.data || []) as FollowupDetailReportItem[]).filter((item) => item.extensions.length > 0);
  if (items.length === 0) return null;

  return (
    <div className="space-y-3 sm:space-y-3.5 print:break-before-page">
      <div className="flex items-center justify-between pb-2 border-b border-line">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-control bg-rose-50 text-rose-700 border border-rose-100/80">
            <CalendarClock size={15} />
          </div>
          <h3 className="text-sm sm:text-base font-semibold text-ink">Followup Extension History</h3>
        </div>
        <span className="text-xs font-medium text-ink-faint">
          {items.length} {items.length === 1 ? 'Lead' : 'Leads'}
        </span>
      </div>

      <div className="space-y-3">
        {items.map((followup) => (
          <div key={followup.id} className="ui-surface p-3.5 sm:p-4 print:break-inside-avoid space-y-2.5">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <p className="text-xs sm:text-sm font-semibold text-ink">{followup.leadName}</p>
              <p className="text-xs font-medium text-ink-faint">Assigned: {followup.assignedUser}</p>
            </div>

            <div className="space-y-2">
              {followup.extensions.map((ext, index) => (
                <div key={`${followup.id}-extension-${index}`} className="rounded-control border border-rose-100/80 bg-rose-50/40 p-2.5 text-xs text-gray-800 space-y-1">
                  <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-rose-900">
                    <span>{ext.originalDate} → {ext.extendedTo}</span>
                    <span className="text-xs text-ink-faint font-normal">
                      By {ext.extendedBy} on {format(new Date(ext.extendedAt), 'dd MMM yyyy, hh:mm a')}
                    </span>
                  </div>
                  {ext.reason && <p className="text-xs text-gray-700"><strong>Reason:</strong> {ext.reason}</p>}
                  {ext.description && <p className="text-xs text-gray-600 whitespace-pre-wrap">{ext.description}</p>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default FollowupExtensionsSection;
