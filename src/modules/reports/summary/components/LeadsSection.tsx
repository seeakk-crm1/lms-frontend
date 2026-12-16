import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchLeadsSummary, SummaryFilters } from '../../../../services/summaryReports.api';
import { Users } from 'lucide-react';
import { format } from 'date-fns';

interface LeadsSectionProps {
  filters: SummaryFilters;
}

const LeadsSection: React.FC<LeadsSectionProps> = ({ filters }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['summary-leads', filters],
    queryFn: () => fetchLeadsSummary(filters),
  });

  if (isLoading) {
    return <div className="h-36 bg-gray-100/80 animate-pulse rounded-control border border-line" />;
  }
  if (!data?.data || data.data.length === 0) return null;

  return (
    <div className="space-y-3 sm:space-y-3.5">
      <div className="flex items-center justify-between pb-2 border-b border-line">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-control bg-blue-50 text-blue-600 border border-blue-100/80">
            <Users size={15} />
          </div>
          <h3 className="text-sm sm:text-base font-semibold text-ink">Lead Creation Summary</h3>
        </div>
        <span className="text-xs font-medium text-ink-faint">
          {data.data.length} {data.data.length === 1 ? 'Lead' : 'Leads'}
        </span>
      </div>

      <div className="ui-surface ui-solid overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="text-xs text-ink-faint bg-gray-50/90 font-semibold border-b border-line">
              <tr>
                <th className="ui-th">Lead Name</th>
                <th className="ui-th">Source</th>
                <th className="ui-th">Stage</th>
                <th className="ui-th">Assigned To</th>
                <th className="ui-th text-right">Created Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.data.map((lead: any) => (
                <tr key={lead.id} className="hover:bg-gray-50/60 transition-colors">
                  <td className="px-3 py-2.5 font-semibold text-ink">{lead.name}</td>
                  <td className="px-3 py-2.5 text-gray-600">{lead.source?.name || '-'}</td>
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                      {lead.stage?.name || '-'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-gray-600">{lead.createdBy?.name || '-'}</td>
                  <td className="px-3 py-2.5 text-right text-ink-faint font-medium">
                    {format(new Date(lead.createdAt), 'dd MMM yyyy, hh:mm a')}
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

export default LeadsSection;
