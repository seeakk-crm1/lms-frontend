import React from 'react';
import { AlertTriangle, PieChart, Target, TrendingDown } from 'lucide-react';
import KpiTile from '../../components/common/KpiTile';
import type { LOBAnalysisSummary } from './types/lobAnalysis.types';

interface LOBKPIStatsProps {
  data?: LOBAnalysisSummary;
  loading?: boolean;
}

const LOBKPIStats: React.FC<LOBKPIStatsProps> = ({ data, loading }) => {
  if (loading && !data) {
    return (
      <section className="ui-stats sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="ui-surface h-[76px] sm:h-[80px] p-3 sm:p-3.5 animate-pulse"
          />
        ))}
      </section>
    );
  }

  const topStage = data?.stage_wise?.[0];
  const lobPercentage = data?.lob_percentage || 0;
  const percentageTone =
    lobPercentage >= 35
      ? 'text-rose-700 bg-rose-50 border-rose-100'
      : lobPercentage >= 20
        ? 'text-amber-700 bg-amber-50 border-amber-100'
        : 'text-emerald-700 bg-emerald-50 border-emerald-100';

  const cards = [
    {
      label: 'Total Leads',
      value: (data?.total_leads ?? 0).toLocaleString(),
      icon: Target,
      valueColor: 'text-ink',
      subtitle: 'Reference base',
    },
    {
      label: 'LOB Leads',
      value: (data?.total_lob_leads ?? 0).toLocaleString(),
      icon: TrendingDown,
      valueColor: 'text-rose-700',
      subtitle: 'Filtered exits',
    },
    {
      label: 'LOB Percentage',
      value: `${lobPercentage}%`,
      icon: PieChart,
      valueColor: 'text-ink',
      subtitle: lobPercentage >= 35 ? 'High risk' : lobPercentage >= 20 ? 'Watch closely' : 'Healthy',
      badgeTone: percentageTone,
    },
    {
      label: 'Top Exit Stage',
      value: topStage?.stage || 'No data',
      icon: AlertTriangle,
      valueColor: 'text-ink',
      subtitle: topStage ? `${topStage.count} events` : 'Awaiting data',
    },
  ];

  return (
    <dl className="ui-stats sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <KpiTile
          key={card.label}
          icon={<card.icon size={20} />}
          label={card.label}
          value={card.value}
          valueClassName={card.valueColor}
          hint={card.badgeTone ? <span className={`rounded-full border px-2 py-0.5 font-medium ${card.badgeTone}`}>{card.subtitle}</span> : card.subtitle}
        />
      ))}
    </dl>
  );
};

export default LOBKPIStats;
