import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { motion } from 'framer-motion';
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
            <div className="ui-surface p-5 flex min-w-0 flex-col col-span-1 lg:col-span-2 relative h-[420px]">
                <div className="flex flex-col sm:flex-row justify-between mb-5 gap-4">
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
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="ui-surface ui-lift p-5 flex min-w-0 flex-col col-span-1 lg:col-span-2 relative overflow-hidden h-[420px]"
        >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-5 z-10 gap-4">
                    <div>
                        <h3 className="ui-section-title">Growth Velocity — Lead Acquisition</h3>
                        <p className="ui-hint mt-0.5">Daily new lead generation volume</p>
                    </div>
                    <div className="flex items-center gap-1 rounded-control border border-accent/25 bg-white p-0.5 shrink-0">
                    {filters.map(({ label, value }) => (
                        <button
                            key={value}
                            type="button"
                            aria-pressed={selectedRange === value}
                            onClick={() => void fetchDashboardData({ range: value })}
                            disabled={isRefreshing}
                            className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-wait ${selectedRange === value ? 'bg-accent-soft text-emerald-900' : 'text-ink-soft hover:text-ink'
                                }`}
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
                        <CartesianGrid vertical={false} stroke="#e5e7eb" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#6a7282', fontSize: 12 }} dy={10} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6a7282', fontSize: 12 }} />
                        <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', boxShadow: 'none', padding: '8px 12px', fontSize: 14 }} itemStyle={{ color: '#047857' }} cursor={{ stroke: '#9ca3af', strokeWidth: 1 }} />
                        <Area type="monotone" dataKey="leads" stroke="#047857" strokeWidth={2} fillOpacity={0.08} fill="#047857" animationDuration={400} animationEasing="ease-in-out" />
                    </AreaChart>
                </ResponsiveContainer>
                )}
            </div>
        </motion.div>
    );
};

export default LeadGrowthChart;
