import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchRevenueSummary, SummaryFilters } from '../../../../services/summaryReports.api';
import { IndianRupee } from 'lucide-react';
import { formatCurrency } from '../../../../utils/currency';
import { format } from 'date-fns';

interface RevenueActivitySectionProps {
  filters: SummaryFilters;
}

const RevenueActivitySection: React.FC<RevenueActivitySectionProps> = ({ filters }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['summary-revenue', filters],
    queryFn: () => fetchRevenueSummary(filters),
  });

  if (isLoading) return <div className="h-32 bg-gray-100/80 animate-pulse rounded-control border border-line" />;
  if (!data?.data || data.data.length === 0) return null;

  return (
    <div className="space-y-3 sm:space-y-3.5">
      <div className="flex items-center justify-between pb-2 border-b border-line">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-control bg-amber-50 text-amber-700 border border-amber-100/80">
            <IndianRupee size={15} />
          </div>
          <h3 className="text-sm sm:text-base font-semibold text-ink">Revenue Activity</h3>
        </div>
        <span className="text-xs font-medium text-ink-faint">
          {data.data.length} {data.data.length === 1 ? 'Entry' : 'Entries'}
        </span>
      </div>

      <div className="ui-surface ui-solid overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="text-xs text-ink-faint bg-gray-50/90 font-semibold border-b border-line">
              <tr>
                <th className="ui-th">Lead Name</th>
                <th className="ui-th">Amount</th>
                <th className="ui-th">Recorded By</th>
                <th className="ui-th text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.data.map((rev: any) => (
                <tr key={rev.id} className="hover:bg-gray-50/60 transition-colors">
                  <td className="px-3 py-2.5 font-semibold text-ink">{rev.lead?.name || '-'}</td>
                  <td className="px-3 py-2.5 font-semibold text-emerald-700">{formatCurrency(rev.amount)}</td>
                  <td className="px-3 py-2.5 text-gray-600">{rev.createdBy?.name || '-'}</td>
                  <td className="px-3 py-2.5 text-right text-ink-faint">
                    {format(new Date(rev.createdAt), 'dd MMM yyyy')}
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

export default RevenueActivitySection;
