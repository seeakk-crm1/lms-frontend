import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import useDashboardStore from '../../store/useDashboardStore';

const RecentActivityWidget: React.FC = () => {
    const activities = useDashboardStore((state) => state.activities);
    const isLoading = useDashboardStore((state) => state.isLoading);

    if (isLoading) {
        return (
            <div className="ui-surface p-5 flex flex-col h-full">
                <div className="flex justify-between items-center mb-5">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gray-100 animate-pulse"></div>
                        <div>
                            <div className="w-24 h-4 bg-gray-100 rounded mb-1 animate-pulse"></div>
                            <div className="w-16 h-3 bg-gray-50 rounded animate-pulse"></div>
                        </div>
                    </div>
                </div>
                <div className="flex flex-col gap-4 flex-1">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="flex gap-4 items-start">
                            <div className="w-10 h-10 rounded-full bg-gray-100 animate-pulse shrink-0"></div>
                            <div className="flex-1">
                                <div className="w-full h-4 bg-gray-100 rounded mb-2 animate-pulse"></div>
                                <div className="w-3/4 h-3 bg-gray-50 rounded animate-pulse"></div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="ui-surface ui-lift p-5 flex flex-col h-full"
        >
            <div className="mb-5">
                <h3 className="ui-section-title">Live Activity</h3>
                <p className="ui-hint mt-0.5">Team updates</p>
            </div>

            {activities.length === 0 ? (
                <div className="flex-1 flex items-center justify-center rounded-control bg-gray-50 px-4 text-center text-sm text-ink-soft">
                    No recent activity in this workspace yet.
                </div>
            ) : (
            <div className="flex flex-col gap-4 flex-1">
                {activities.map((act) => (
                    <div key={act.id} className="flex gap-3 items-start">
                        <div className="shrink-0 w-9 h-9 rounded-full bg-accent-soft flex items-center justify-center text-sm font-semibold text-emerald-900 overflow-hidden">
                            {act.avatar ? (
                                <img src={act.avatar} alt={act.user} className="w-full h-full object-cover" />
                            ) : (
                                act.user.charAt(0)
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm text-ink-soft">
                                <span className="font-medium text-ink">{act.user}</span> {act.action}{' '}
                                <span className="font-medium text-ink">{act.target}</span>
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-faint">
                                {act.status === 'closed' && <CheckCircle2 size={16} className="text-emerald-700" aria-hidden="true" />}
                                {act.status === 'pending' && <span className="h-2 w-2 rounded-full bg-amber-500" />}
                                {act.status === 'assigned' && <span className="h-2 w-2 rounded-full bg-blue-500" />}
                                <span>{act.time}</span>
                            </p>
                        </div>
                    </div>
                ))}
            </div>
            )}
        </motion.div>
    );
};

export default RecentActivityWidget;
