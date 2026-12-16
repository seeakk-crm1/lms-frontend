import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchTimeline, SummaryFilters } from '../../../../services/summaryReports.api';
import { Activity } from 'lucide-react';
import { format } from 'date-fns';

interface ActivityTimelineSectionProps {
  filters: SummaryFilters;
}

const ActivityTimelineSection: React.FC<ActivityTimelineSectionProps> = ({ filters }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['summary-timeline', filters],
    queryFn: () => fetchTimeline(filters),
  });

  if (isLoading) return <div className="h-32 bg-gray-100/80 animate-pulse rounded-control border border-line" />;
  if (!data?.data || data.data.length === 0) return null;

  return (
    <div className="space-y-3 sm:space-y-3.5">
      <div className="flex items-center justify-between pb-2 border-b border-line">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-control bg-emerald-50 text-emerald-700 border border-emerald-100/80">
            <Activity size={15} />
          </div>
          <h3 className="text-sm sm:text-base font-semibold text-ink">Activity Timeline Stream</h3>
        </div>
        <span className="text-xs font-medium text-ink-faint">
          {data.data.length} {data.data.length === 1 ? 'Event' : 'Events'}
        </span>
      </div>

      <div className="ui-surface p-3.5 sm:p-4">
        <div className="space-y-3 relative before:absolute before:inset-0 before:left-3 before:h-full before:w-0.5 before:bg-line">
          {data.data.map((item: any) => (
            <div key={item.id} className="relative flex items-start gap-3 pl-1">
              <div className="flex items-center justify-center w-5 h-5 rounded-full border-2 border-white bg-emerald-700 text-white shrink-0 z-10 mt-1">
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
              </div>
              <div className="flex-1 rounded-control bg-gray-50/80 p-2.5 border border-line">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-semibold text-ink text-xs">{item.activityType.replace(/_/g, ' ')}</span>
                  <span className="text-xs text-ink-faint font-medium">{format(new Date(item.createdAt), 'hh:mm a')}</span>
                </div>
                {item.lead && (
                  <div className="text-xs text-gray-600 space-y-0.5">
                    <p><span className="text-ink-faint">Lead:</span> <strong className="text-gray-800">{item.lead.name}</strong></p>
                    {item.lead.source && <p><span className="text-ink-faint">Source:</span> {item.lead.source.name}</p>}
                  </div>
                )}
                {item.createdBy && (
                  <p className="text-xs text-ink-faint mt-1.5 font-medium">Logged by {item.createdBy.name}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ActivityTimelineSection;
