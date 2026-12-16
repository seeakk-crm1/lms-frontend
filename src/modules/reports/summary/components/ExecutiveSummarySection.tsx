import React from 'react';
import KpiTile from '../../../../components/common/KpiTile';
import { useQuery } from '@tanstack/react-query';
import { fetchOverviewCard, SummaryFilters } from '../../../../services/summaryReports.api';
import { Briefcase, CheckCircle, IndianRupee, Sparkles } from 'lucide-react';
import { formatCurrency } from '../../../../utils/currency';

interface ExecutiveSummarySectionProps {
  filters: SummaryFilters;
}

const ExecutiveSummarySection: React.FC<ExecutiveSummarySectionProps> = ({ filters }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['summary-overview', filters],
    queryFn: () => fetchOverviewCard(filters),
  });

  if (isLoading) {
    return <div className="h-28 bg-gray-100/80 animate-pulse rounded-control border border-line" />;
  }
  if (!data) return null;

  return (
    <div className="space-y-3 sm:space-y-3.5">
      {/* Executive Insight banner */}
      {data.aiInsight && (
        <div className="ui-surface p-3 sm:p-4 flex items-start gap-3">
          <div className="ui-icon-tile-soft">
            <Sparkles size={16} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink">Executive Insight</p>
            <p className="mt-0.5 text-xs text-ink-soft leading-relaxed">{data.aiInsight}</p>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <dl className="ui-stats sm:grid-cols-3">
        <KpiTile icon={<Briefcase size={20} />} label="Leads Created" value={data.leadsCreated} />
        <KpiTile icon={<CheckCircle size={20} />} label="Followups Completed" value={data.followupsCompleted} />
        <KpiTile icon={<IndianRupee size={20} />} label="Revenue Generated" value={formatCurrency(data.revenueGenerated)} />
      </dl>
    </div>
  );
};

export default ExecutiveSummarySection;
