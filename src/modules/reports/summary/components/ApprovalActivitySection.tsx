import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchApprovalsSummary, SummaryFilters } from '../../../../services/summaryReports.api';
import { CheckSquare } from 'lucide-react';
import { format } from 'date-fns';

interface ApprovalActivitySectionProps {
  filters: SummaryFilters;
}

const ApprovalActivitySection: React.FC<ApprovalActivitySectionProps> = ({ filters }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['summary-approvals', filters],
    queryFn: () => fetchApprovalsSummary(filters),
  });

  if (isLoading) return <div className="h-32 bg-gray-100/80 animate-pulse rounded-control border border-line" />;
  if (!data?.data || data.data.length === 0) return null;

  return (
    <div className="space-y-3 sm:space-y-3.5">
      <div className="flex items-center justify-between pb-2 border-b border-line">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-control bg-teal-50 text-teal-600 border border-teal-100/80">
            <CheckSquare size={15} />
          </div>
          <h3 className="text-sm sm:text-base font-semibold text-ink">Approval Activity</h3>
        </div>
        <span className="text-xs font-medium text-ink-faint">
          {data.data.length} {data.data.length === 1 ? 'Approval' : 'Approvals'}
        </span>
      </div>

      <div className="ui-surface ui-solid overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="text-xs text-ink-faint bg-gray-50/90 font-semibold border-b border-line">
              <tr>
                <th className="ui-th">Lead Name</th>
                <th className="ui-th">Requested By</th>
                <th className="ui-th">Status</th>
                <th className="ui-th">Approved By</th>
                <th className="ui-th text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.data.map((approval: any) => (
                <tr key={approval.id} className="hover:bg-gray-50/60 transition-colors">
                  <td className="px-3 py-2.5 font-semibold text-ink">{approval.lead?.name || '-'}</td>
                  <td className="px-3 py-2.5 text-gray-600">{approval.requestedBy?.name || '-'}</td>
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                      <span className="ui-code">{approval.status}</span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-gray-600">{approval.approvedBy?.name || '-'}</td>
                  <td className="px-3 py-2.5 text-right text-ink-faint font-medium">
                    {format(new Date(approval.createdAt), 'dd MMM yyyy, hh:mm a')}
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

export default ApprovalActivitySection;
