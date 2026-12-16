import React from 'react';
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { BriefcaseBusiness } from 'lucide-react';
import useDashboardStore from '../../store/useDashboardStore';

const LOBAnalysisWidget: React.FC = () => {
    const lobData = useDashboardStore((state) => state.lobData);
    const isLoading = useDashboardStore((state) => state.isLoading);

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
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="ui-surface p-4 flex flex-col h-full"
        >
            <div className="mb-4">
                <h3 className="ui-section-title">LOB Analysis</h3>
                <p className="ui-hint mt-0.5">Lost Leads by Stage</p>
            </div>

            <div className="h-[220px] min-w-0 w-full relative z-10 pt-2">
                {lobData.length === 0 ? (
                    <div className="h-full flex items-center justify-center rounded-control bg-gray-50 px-4 text-center text-sm text-ink-soft">
                        No LOB movement recorded yet.
                    </div>
                ) : (
                <ResponsiveContainer width="100%" height={220} minWidth={0}>
                    <BarChart data={lobData} margin={{ top: 0, right: 0, left: -25, bottom: 0 }} barSize={24}>
                        <CartesianGrid vertical={false} stroke="#e5e7eb" />
                        <XAxis
                            dataKey="name"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#6a7282', fontSize: 12 }}
                            dy={10}
                        />
                        <YAxis
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#6a7282', fontSize: 12 }}
                        />
                        <Tooltip
                            cursor={{ fill: '#f9fafb' }}
                            contentStyle={{ borderRadius: '6px', border: '1px solid #e5e7eb', boxShadow: 'none', padding: '8px 12px', fontSize: 14 }}
                            itemStyle={{ color: 'var(--color-emerald-700)' }}
                        />
                        <Bar
                            dataKey="lost"
                            fill="var(--color-emerald-700)"
                            radius={[2, 2, 0, 0]}
                            animationDuration={400}
                        />
                    </BarChart>
                </ResponsiveContainer>
                )}
            </div>
        </motion.div>
    );
};

export default LOBAnalysisWidget;
