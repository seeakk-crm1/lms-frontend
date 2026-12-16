import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchTargetsSummary, SummaryFilters } from '../../../../services/summaryReports.api';
import { Target } from 'lucide-react';
import { format } from 'date-fns';

interface TargetActivitySectionProps {
  filters: SummaryFilters;
}

const TargetActivitySection: React.FC<TargetActivitySectionProps> = ({ filters }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['summary-targets', filters],
    queryFn: () => fetchTargetsSummary(filters),
  });

  if (isLoading) return <div className="h-32 bg-gray-100/80 animate-pulse rounded-control border border-line" />;
  if (!data?.data || data.data.length === 0) return null;

  return (
    <div className="space-y-3 sm:space-y-3.5">
      <div className="flex items-center justify-between pb-2 border-b border-line">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-control bg-rose-50 text-rose-700 border border-rose-100/80">
            <Target size={15} />
          </div>
          <h3 className="text-sm sm:text-base font-semibold text-ink">Target Activity</h3>
        </div>
        <span className="text-xs font-medium text-ink-faint">
          {data.data.length} {data.data.length === 1 ? 'Target' : 'Targets'}
        </span>
      </div>

      <div className="ui-surface ui-solid overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="text-xs text-ink-faint bg-gray-50/90 font-semibold border-b border-line">
              <tr>
                <th className="ui-th">User</th>
                <th className="ui-th">Target Cycle</th>
                <th className="ui-th">Status</th>
                <th className="ui-th text-right">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.data.map((target: any) => (
                <tr key={target.id} className="hover:bg-gray-50/60 transition-colors">
                  <td className="px-3 py-2.5 font-semibold text-ink">{target.user?.name || '-'}</td>
                  <td className="px-3 py-2.5 text-gray-600">{target.targetCycle?.name || '-'}</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                        target.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {target.isActive ? 'Active' : 'Locked'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right text-ink-faint">
                    {format(new Date(target.updatedAt), 'dd MMM yyyy, hh:mm a')}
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

export default TargetActivitySection;
