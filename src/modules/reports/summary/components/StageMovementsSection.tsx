import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchStageMovementsSummary, SummaryFilters } from '../../../../services/summaryReports.api';
import { ArrowRightLeft } from 'lucide-react';
import { format } from 'date-fns';

interface StageMovementsSectionProps {
  filters: SummaryFilters;
}

const StageMovementsSection: React.FC<StageMovementsSectionProps> = ({ filters }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['summary-stage-movements', filters],
    queryFn: () => fetchStageMovementsSummary(filters),
  });

  if (isLoading) return <div className="h-32 bg-gray-100/80 animate-pulse rounded-control border border-line" />;
  if (!data?.data || data.data.length === 0) return null;

  return (
    <div className="space-y-3 sm:space-y-3.5">
      <div className="flex items-center justify-between pb-2 border-b border-line">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-control bg-indigo-50 text-indigo-600 border border-indigo-100/80">
            <ArrowRightLeft size={15} />
          </div>
          <h3 className="text-sm sm:text-base font-semibold text-ink">Lead Stage Movements</h3>
        </div>
        <span className="text-xs font-medium text-ink-faint">
          {data.data.length} {data.data.length === 1 ? 'Movement' : 'Movements'}
        </span>
      </div>

      <div className="ui-surface ui-solid overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="text-xs text-ink-faint bg-gray-50/90 font-semibold border-b border-line">
              <tr>
                <th className="ui-th">Lead Name</th>
                <th className="ui-th">Stage Transition</th>
                <th className="ui-th">Changed By</th>
                <th className="ui-th text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.data.map((movement: any) => (
                <tr key={movement.id} className="hover:bg-gray-50/60 transition-colors">
                  <td className="px-3 py-2.5 font-semibold text-ink">{movement.lead?.name || '-'}</td>
                  <td className="px-3 py-2.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <span className="px-2 py-0.5 rounded-control bg-gray-100 text-gray-700 border border-line">
                        {movement.fromStage?.name || 'Initial'}
                      </span>
                      <ArrowRightLeft size={11} className="text-ink-faint" />
                      <span className="px-2 py-0.5 rounded-control bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {movement.toStage?.name || '-'}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-gray-600">{movement.createdBy?.name || '-'}</td>
                  <td className="px-3 py-2.5 text-right text-ink-faint font-medium">
                    {format(new Date(movement.createdAt), 'dd MMM yyyy, hh:mm a')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default StageMovementsSection;
