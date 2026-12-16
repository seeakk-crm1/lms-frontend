import React from 'react';
import KpiTile from '../../../../components/common/KpiTile';
import { useQuery } from '@tanstack/react-query';
import { fetchCompanySummary, SummaryFilters } from '../../../../services/summaryReports.api';
import { Building2, Trophy, Coins, Users } from 'lucide-react';
import { formatCurrency } from '../../../../utils/currency';

interface CompanyReportViewProps {
  filters: SummaryFilters;
}

const CompanyReportView: React.FC<CompanyReportViewProps> = ({ filters }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['summary-company', filters],
    queryFn: () => fetchCompanySummary(filters),
  });

  if (isLoading) {
    return <div className="h-44 bg-gray-100/80 animate-pulse rounded-control border border-line" />;
  }
  if (!data?.userStats) return null;

  const totalRevenue = data.userStats.reduce((sum: number, u: any) => sum + u.revenueGenerated, 0);
  const totalLeads = data.userStats.reduce((sum: number, u: any) => sum + u.leadsCreated, 0);

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Section Header */}
      <div className="flex items-center gap-2 pb-2 border-b border-line">
        <div className="flex h-7 w-7 items-center justify-center rounded-control bg-indigo-50 text-indigo-600 border border-indigo-100/80">
          <Building2 size={15} />
        </div>
        <h2 className="text-sm sm:text-base font-semibold text-ink">Company-Wide Activity Overview</h2>
      </div>

      {/* Compact KPI Cards */}
      <dl className="ui-stats sm:grid-cols-2">
        <KpiTile icon={<Coins size={20} />} label="Total Revenue Generated" value={formatCurrency(totalRevenue)} hint="All users" />
        <KpiTile icon={<Users size={20} />} label="Total Leads Created" value={totalLeads.toLocaleString()} hint="New pipeline" />
      </dl>


      {/* User Performance Ranking Table */}
      <div className="ui-surface ui-solid overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-line bg-gray-50/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="text-amber-700" size={15} />
            <h3 className="text-xs sm:text-sm font-semibold text-ink">User Performance Ranking</h3>
          </div>
          <span className="text-xs font-medium text-ink-faint">
            {data.userStats.length} {data.userStats.length === 1 ? 'User' : 'Users'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-gray-600">
            <thead className="text-xs text-ink-faint bg-gray-50/90 font-semibold border-b border-line">
              <tr>
                <th className="ui-th">Rank</th>
                <th className="ui-th">User</th>
                <th className="ui-th">Role</th>
                <th className="ui-th">Branch</th>
                <th className="ui-th text-center">Leads Created</th>
                <th className="ui-th text-right">Revenue Generated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.userStats.map((user: any, index: number) => (
                <tr key={user.userId} className="hover:bg-gray-50/60 transition-colors">
                  <td className="px-3 py-2.5 font-medium text-ink-faint">#{index + 1}</td>
                  <td className="px-3 py-2.5 font-semibold text-ink">{user.name}</td>
                  <td className="px-3 py-2.5 text-ink-faint">{user.role}</td>
                  <td className="px-3 py-2.5 text-ink-faint">{user.branch}</td>
                  <td className="px-3 py-2.5 text-center font-semibold text-gray-800">{user.leadsCreated}</td>
                  <td className="px-3 py-2.5 text-right font-semibold text-emerald-700">{formatCurrency(user.revenueGenerated)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default CompanyReportView;
