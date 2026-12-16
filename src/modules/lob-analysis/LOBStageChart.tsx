import React, { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3 } from 'lucide-react';
import type { LOBAnalysisSummary, LOBStageBreakdown } from './types/lobAnalysis.types';

interface LOBStageChartProps {
  breakdown?: LOBStageBreakdown;
  summary?: LOBAnalysisSummary;
  loading?: boolean;
}

const colors = [
  'var(--color-emerald-700)',
  '#b98a2f',
  '#b4574a',
  '#3f7f95',
  '#77689f',
  '#7fae63',
];

const LOBStageChart: React.FC<LOBStageChartProps> = ({ breakdown, summary, loading }) => {
  const chartData = useMemo(() => {
    if (summary?.stage_wise?.length) {
      return summary.stage_wise.map((item) => ({
        stage: item.stage,
        count: item.count,
      }));
    }

    if (breakdown?.labels?.length && breakdown?.lob_counts?.length) {
      return breakdown.labels.map((label, index) => ({
        stage: label,
        count: breakdown.lob_counts[index] || 0,
      }));
    }

    return [];
  }, [breakdown, summary]);

  const totalReferenced = breakdown?.total_reference || summary?.total_leads || 0;

  return (
    <section className="ui-surface p-3.5 sm:p-4 flex flex-col justify-between">
      <div className="mb-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-line">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-control bg-emerald-50 text-emerald-700 border border-emerald-100/80">
            <BarChart3 size={15} />
          </div>
          <div>
            <h2 className="text-xs sm:text-sm font-semibold text-ink">Where Leads Fall Into LOB</h2>
            <p className="text-xs text-ink-faint">Volume breakdown by lead pipeline stage</p>
          </div>
        </div>
        <div className="text-xs font-medium text-ink-faint bg-gray-50 border border-line rounded-control px-2.5 py-1 self-start sm:self-auto">
          <span className="font-semibold text-ink">{totalReferenced.toLocaleString()}</span> leads referenced
        </div>
      </div>

      {loading && !chartData.length ? (
        <div className="h-[260px] sm:h-[280px] animate-pulse rounded-control bg-gray-50 border border-line" />
      ) : chartData.length ? (
        <div className="h-[260px] sm:h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-gray-200)" />
              <XAxis
                dataKey="stage"
                tickLine={false}
                axisLine={{ stroke: 'var(--color-gray-200)' }}
                tick={{ fill: 'var(--color-gray-600)', fontSize: 11, fontWeight: 500 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--color-gray-600)', fontSize: 11, fontWeight: 500 }}
                allowDecimals={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(47, 143, 70, 0.07)' }}
                contentStyle={{
                  borderRadius: 14,
                  borderColor: 'var(--color-gray-200)',
                  boxShadow: '0 12px 28px -12px rgba(16, 60, 30, 0.35)',
                  fontSize: 12,
                  padding: '8px 12px',
                }}
              />
              <Bar dataKey="count" radius={[5, 5, 0, 0]}>
                {chartData.map((item, index) => (
                  <Cell key={`${item.stage}-${index}`} fill={colors[index % colors.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex h-[260px] sm:h-[280px] items-center justify-center rounded-control border border-dashed border-line bg-gray-50/50 text-center p-4">
          <div>
            <p className="text-xs sm:text-sm font-semibold text-gray-800">No stage breakdown available</p>
            <p className="mt-1 text-xs text-ink-faint">Try widening your date range or adjusting applied filters.</p>
          </div>
        </div>
      )}
    </section>
  );
};

export default LOBStageChart;
