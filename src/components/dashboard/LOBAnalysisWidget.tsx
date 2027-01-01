import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { TrendingDown } from 'lucide-react';
import { prefersReducedMotion } from '../../utils/reducedMotion';
import { LoadError, retryDashboard, useWidgetFailed } from './LoadError';
import useDashboardStore from '../../store/useDashboardStore';

const LOBAnalysisWidget: React.FC = () => {
    const lobData = useDashboardStore((state) => state.lobData);
    const isLoading = useDashboardStore((state) => state.isLoading);
    const failed = useWidgetFailed('lob');

    if (isLoading) {
        return (
            <div className="ui-surface p-4 flex flex-col h-full">
                <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gray-100 animate-pulse"></div>
                        <div>
                            <div className="w-24 h-4 bg-gray-100 rounded mb-1 animate-pulse"></div>
                            <div className="w-32 h-3 bg-gray-50 rounded animate-pulse"></div>
                        </div>
                    </div>
                </div>
                <div className="flex-1 w-full bg-gray-50/50 rounded-control animate-pulse min-h-[200px]"></div>
            </div>
        );
    }

    return (
        <div
            style={{ '--i': 7 } as React.CSSProperties}
            className="ui-rise ui-surface ui-lift p-4 flex flex-col h-full"
        >
            <div className="mb-4">
                <div className="flex items-center gap-3">
                    <span className="ui-icon-tile-soft"><TrendingDown size={18} aria-hidden="true" /></span>
                    <div className="min-w-0">
                        <h3 className="ui-section-title">LOB Analysis</h3>
                        <p className="ui-hint">Lost Leads by Stage</p>
                    </div>
                </div>
            </div>

            <div className="h-[220px] min-w-0 w-full relative z-10 pt-2">
                {failed ? (
                <LoadError what="the LOB analysis" onRetry={retryDashboard} className="h-full" />
            ) : lobData.length === 0 ? (
                    <div className="h-full flex items-center justify-center rounded-control bg-gray-50 px-4 text-center text-sm text-ink-soft">
                        No LOB movement recorded yet.
                    </div>
                ) : (
                <ResponsiveContainer width="100%" height={220} minWidth={0}>
                    <BarChart data={lobData} margin={{ top: 0, right: 0, left: -25, bottom: 0 }} barSize={24}>
                        <defs>
                            <linearGradient id="lob-bar" x1="0" x2="0" y1="0" y2="1">
                                <stop offset="0%" stopColor="var(--color-accent)" />
                                <stop offset="100%" stopColor="var(--color-emerald-700)" />
                            </linearGradient>
                        </defs>
                        <CartesianGrid vertical={false} stroke="var(--color-gray-200)" />
                        <XAxis
                            dataKey="name"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: 'var(--color-gray-500)', fontSize: 12 }}
                            dy={10}
                        />
                        <YAxis
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: 'var(--color-gray-500)', fontSize: 12 }}
                        />
                        <Tooltip
                            cursor={{ fill: 'rgb(110 188 67 / 0.1)' }}
                            contentStyle={{ borderRadius: '12px', border: '1px solid var(--color-gray-200)', boxShadow: 'var(--shadow-float)', padding: '8px 12px', fontSize: 14 }}
                            itemStyle={{ color: 'var(--color-emerald-700)' }}
                        />
                        <Bar
                            dataKey="lost"
                            fill="url(#lob-bar)"
                            radius={[8, 8, 0, 0]}
                            isAnimationActive={!prefersReducedMotion()}
                            animationDuration={300}
                        />
                    </BarChart>
                </ResponsiveContainer>
                )}
            </div>
        </div>
    );
};

export default LOBAnalysisWidget;
