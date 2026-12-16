import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { History } from 'lucide-react';
import { fetchFollowupsDetailReport, SummaryFilters } from '../../../../services/summaryReports.api';
import type { FollowupDetailReportItem } from '../../shared/followupReport.types';

interface FollowupHistoryTimelineSectionProps {
  filters: SummaryFilters;
}

const FollowupHistoryTimelineSection: React.FC<FollowupHistoryTimelineSectionProps> = ({ filters }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['summary-followups-detail', filters],
    queryFn: () => fetchFollowupsDetailReport(filters),
  });

  if (isLoading) return <div className="h-32 animate-pulse rounded-control bg-gray-100/80 border border-line" />;
  if (!data?.data || data.data.length === 0) return null;

  return (
    <div className="space-y-3 sm:space-y-3.5 print:break-before-page">
      <div className="flex items-center justify-between pb-2 border-b border-line">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-control bg-indigo-50 text-indigo-600 border border-indigo-100/80">
            <History size={15} />
          </div>
          <h3 className="text-sm sm:text-base font-semibold text-ink">Followup History Timeline</h3>
        </div>
        <span className="text-xs font-medium text-ink-faint">
          {data.data.length} {data.data.length === 1 ? 'Lead' : 'Leads'}
        </span>
      </div>

      <div className="space-y-3">
        {(data.data as FollowupDetailReportItem[]).map((followup) => (
          <div key={followup.id} className="ui-surface p-3.5 sm:p-4 print:break-inside-avoid space-y-2.5">
            <div className="flex items-center justify-between border-b border-line pb-2">
              <p className="text-xs sm:text-sm font-semibold text-ink">{followup.leadName}</p>
              <p className="text-xs font-medium text-ink-faint">{followup.followupType} · {followup.status}</p>
            </div>

            <div className="space-y-2.5 pl-1">
              {followup.timeline.map((entry, index) => (
                <div key={`${followup.id}-history-${index}`} className="border-l-2 border-indigo-200 pl-3 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-ink-faint">{entry.time}</span>
                    <p className="text-xs font-semibold text-ink">{entry.event}</p>
                  </div>
                  {entry.detail && <p className="text-xs text-gray-700 whitespace-pre-wrap">{entry.detail}</p>}
                  {entry.reason && <p className="text-xs text-gray-600"><strong>Reason:</strong> {entry.reason}</p>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default FollowupHistoryTimelineSection;
