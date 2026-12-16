import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp } from 'lucide-react';
import { prefersReducedMotion } from '../../utils/reducedMotion';
import useDashboardStore from '../../store/useDashboardStore';

const LeadGrowthChart: React.FC = () => {
    const leadGrowthData = useDashboardStore((state) => state.leadGrowthData);
    const isLoading = useDashboardStore((state) => state.isLoading);
    const isRefreshing = useDashboardStore((state) => state.isRefreshing);
    const selectedRange = useDashboardStore((state) => state.selectedRange);
    const fetchDashboardData = useDashboardStore((state) => state.fetchDashboardData);

    const filters = [
        { label: '7 Days', value: '7d' as const },
        { label: '30 Days', value: '30d' as const },
        { label: '12 Months', value: '12m' as const },
    ];

    if (isLoading) {
        return (
            <div className="ui-surface p-4 flex min-w-0 flex-col col-span-1 lg:col-span-2 relative h-[420px]">
                <div className="flex flex-col sm:flex-row justify-between mb-4 gap-4">
                    <div className="w-1/3">
                        <div className="h-6 w-3/4 bg-gray-100 rounded-control animate-pulse mb-2"></div>
                        <div className="h-4 w-1/2 bg-gray-50 rounded-control animate-pulse"></div>
                    </div>
                    <div className="flex gap-2">
                        <div className="h-8 w-16 bg-gray-100 rounded-control animate-pulse"></div>
                        <div className="h-8 w-16 bg-gray-100 rounded-control animate-pulse"></div>
                    </div>
                </div>
                <div className="flex-1 w-full bg-gray-50/50 rounded-control animate-pulse"></div>
            </div>
        );
    }

    return (
        <div
            style={{ '--i': 2 } as React.CSSProperties}
            className="ui-rise ui-surface p-4 flex min-w-0 flex-col col-span-1 lg:col-span-2 relative overflow-hidden h-[420px]"
        >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 z-10 gap-4">
                    <div>
                        <div className="flex items-center gap-3">
                            <span className="ui-icon-tile-soft"><TrendingUp size={18} aria-hidden="true" /></span>
                            <div className="min-w-0">
                                <h3 className="ui-section-title">Growth Velocity — Lead Acquisition</h3>
                                <p className="ui-hint">Daily new lead generation volume</p>
                            </div>
                        </div>
                    </div>
                    <div className="ui-segment h-8 self-start">
                    {filters.map(({ label, value }) => (
                        <button
                            key={value}
                            type="button"
                            aria-pressed={selectedRange === value}
                            onClick={() => void fetchDashboardData({ range: value })}
                            disabled={isRefreshing}
                            className="ui-segment-btn"
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </div>
            <div className="min-h-0 min-w-0 w-full flex-1">
                {leadGrowthData.length === 0 ? (
                    <div className="h-full flex items-center justify-center rounded-control bg-gray-50 px-4 text-center text-sm text-ink-soft">
                        No lead activity available for this range yet.
                    </div>
                ) : (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <AreaChart data={leadGrowthData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                        <defs>
                            <linearGradient id="lead-growth" x1="0" x2="0" y1="0" y2="1">
                                <stop offset="0%" stopColor="var(--color-accent)" stopOpacity={0.45} />
                                <stop offset="100%" stopColor="var(--color-accent)" stopOpacity={0.02} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid vertical={false} stroke="var(--color-gray-200)" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--color-gray-500)', fontSize: 12 }} dy={10} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--color-gray-500)', fontSize: 12 }} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid var(--color-gray-200)', boxShadow: 'var(--shadow-float)', padding: '8px 12px', fontSize: 14 }} itemStyle={{ color: 'var(--color-emerald-700)' }} cursor={{ stroke: '#9ca3af', strokeWidth: 1 }} />
                        <Area type="monotone" dataKey="leads" stroke="var(--color-emerald-700)" strokeWidth={2.5} fill="url(#lead-growth)" isAnimationActive={!prefersReducedMotion()} animationDuration={300} animationEasing="ease-in-out" />
                    </AreaChart>
                </ResponsiveContainer>
                )}
            </div>
        </div>
    );
};

export default LeadGrowthChart;
