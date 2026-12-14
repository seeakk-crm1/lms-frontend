import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, IndianRupee, Target, TrendingDown, TrendingUp, Users, type LucideIcon } from 'lucide-react';
import useDashboardStore from '../../store/useDashboardStore';
import type { DashboardPreferenceItem } from '../../types/dashboardPreferences.types';

const iconMap: Record<string, LucideIcon> = { Target, Users, CheckCircle2, TrendingUp, IndianRupee };

const getValueFontSize = (val: string | number) => {
    const str = String(val ?? '');
    if (str.length >= 15) return 'text-base sm:text-lg xl:text-xl';
    if (str.length >= 11) return 'text-lg sm:text-xl xl:text-2xl';
    return 'text-xl sm:text-2xl';
};

const getKpiRoute = (title: string): string | null => {
    const normalized = title.trim().toLowerCase();
    if (normalized === 'closed leads') {
        return '/leads/closed';
    }
    if (
        normalized.includes('lead') ||
        normalized.includes('revenue') ||
        normalized === "today's leads" ||
        normalized === 'total leads' ||
        normalized === 'expected revenue' ||
        normalized === 'revenue'
    ) {
        return '/leads';
    }
    if (
        normalized.includes('user') ||
        normalized === 'active users'
    ) {
        return '/admin/users';
    }
    return null;
};

const titleToKeyMap: Record<string, string> = {
    "today's leads": 'today_leads',
    "total leads": 'total_leads',
    "closed leads": 'closed_leads',
    "expected revenue": 'expected_revenue',
    "revenue": 'revenue',
    "total advance": 'total_advance',
    "active users": 'active_users',
};

export interface KPICardsProps {
    cardPreferences?: DashboardPreferenceItem[];
}

const KPICards: React.FC<KPICardsProps> = ({ cardPreferences }) => {
    const navigate = useNavigate();
    const kpiData = useDashboardStore((state) => state.kpiData);
    const isLoading = useDashboardStore((state) => state.isLoading);

    const orderedKpiCards = useMemo(() => {
        if (!cardPreferences || cardPreferences.length === 0) {
            return kpiData.map((kpi) => ({
                ...kpi,
                displayTitle: kpi.title,
                originalTitle: kpi.title,
            }));
        }

        const kpiMapByKey = new Map<string, any>();
        kpiData.forEach((kpi) => {
            const key = titleToKeyMap[kpi.title.trim().toLowerCase()] || kpi.title;
            kpiMapByKey.set(key, kpi);
        });

        const visiblePrefs = cardPreferences.filter((p) => p.isVisible);

        return visiblePrefs
            .map((pref) => {
                const kpi = kpiMapByKey.get(pref.key);
                if (!kpi) return null;
                return {
                    ...kpi,
                    displayTitle: pref.displayTitle || pref.customTitle || kpi.title,
                    originalTitle: kpi.title,
                };
            })
            .filter(Boolean);
    }, [kpiData, cardPreferences]);

    // Skeletons
    if (isLoading) {
        return (
            <div className="ui-stats grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="ui-stat animate-pulse">
                        <div className="h-11 w-11 shrink-0 rounded-full bg-gray-100" />
                        <div>
                            <div className="h-6 w-16 rounded bg-gray-100" />
                            <div className="mt-2 h-3 w-24 rounded bg-gray-100" />
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    if (orderedKpiCards.length === 0) {
        return null;
    }

    return (
        <div className="ui-stats grid-cols-2 lg:grid-cols-4">
            {orderedKpiCards.map((kpi: any, idx: number) => {
                const isUp = kpi.trend === 'up';
                const KpiIcon = iconMap[kpi.iconName] || Target;
                const TrendIcon = isUp ? TrendingUp : TrendingDown;
                const route = getKpiRoute(kpi.originalTitle || kpi.title);
                const isClickable = Boolean(route);

                const handleClick = () => {
                    if (route) {
                        navigate(route);
                    }
                };

                const handleKeyDown = (e: React.KeyboardEvent) => {
                    if ((e.key === 'Enter' || e.key === ' ') && route) {
                        e.preventDefault();
                        navigate(route);
                    }
                };

                return (
                    <div
                        key={kpi.originalTitle || idx}
                        onClick={handleClick}
                        onKeyDown={handleKeyDown}
                        role={isClickable ? 'button' : undefined}
                        tabIndex={isClickable ? 0 : undefined}
                        className={`ui-stat outline-none ${
                            isClickable
                                ? 'ui-lift cursor-pointer focus-visible:ring-2 focus-visible:ring-emerald-500'
                                : ''
                        }`}
                    >
                        <span className="ui-kpi-icon">
                            <KpiIcon size={20} aria-hidden="true" />
                        </span>
                        <div className="w-full min-w-0 sm:flex-1">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                                <h3 className={`font-bold tracking-tight text-ink tabular-nums ${getValueFontSize(kpi.value)}`}>
                                    {kpi.value}
                                </h3>
                                <span
                                    className={`inline-flex items-center gap-1 text-xs font-medium tabular-nums ${isUp ? 'text-emerald-700' : 'text-red-700'}`}
                                >
                                    <TrendIcon size={16} aria-hidden="true" />
                                    {kpi.growth}
                                </span>
                            </div>
                            <p
                                className="truncate text-xs text-ink-soft"
                                title={kpi.displayTitle !== kpi.originalTitle ? `Original metric: ${kpi.originalTitle}` : undefined}
                            >
                                {kpi.displayTitle}
                            </p>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default KPICards;
