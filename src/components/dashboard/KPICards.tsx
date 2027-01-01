import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, IndianRupee, Target, TrendingDown, TrendingUp, Users, type LucideIcon } from 'lucide-react';
import CountUp from '../common/CountUp';
import useDashboardStore from '../../store/useDashboardStore';
import { LoadError, retryDashboard } from './LoadError';
import type { DashboardPreferenceItem } from '../../types/dashboardPreferences.types';

const iconMap: Record<string, LucideIcon> = { Target, Users, CheckCircle2, TrendingUp, IndianRupee };

const getValueFontSize = (val: string | number) => (String(val ?? '').length >= 11 ? 'text-lg sm:text-xl' : 'text-2xl');

const ROUTES: Record<string, string> = {
    today_leads: '/leads',
    total_leads: '/leads',
    closed_leads: '/leads/closed',
    expected_revenue: '/leads',
    revenue: '/leads',
    active_users: '/admin/users',
};

export interface KPICardsProps {
    cardPreferences?: DashboardPreferenceItem[];
}

const KPICards: React.FC<KPICardsProps> = ({ cardPreferences }) => {
    const navigate = useNavigate();
    const kpiData = useDashboardStore((state) => state.kpiData);
    const isLoading = useDashboardStore((state) => state.isLoading);
    const hasError = useDashboardStore((state) => state.error !== null);

    const orderedKpiCards = useMemo(() => {
        if (!cardPreferences || cardPreferences.length === 0) {
            return kpiData.map((kpi) => ({
                ...kpi,
                displayTitle: kpi.label,
            }));
        }

        const kpiMapByKey = new Map<string, any>();
        kpiData.forEach((kpi) => {
            kpiMapByKey.set(kpi.key, kpi);
        });

        const visiblePrefs = cardPreferences.filter((p) => p.isVisible);

        return visiblePrefs
            .map((pref) => {
                const kpi = kpiMapByKey.get(pref.key);
                if (!kpi) return null;
                return {
                    ...kpi,
                    displayTitle: pref.displayTitle || pref.customTitle || kpi.label,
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
                        <div className="h-10 w-10 shrink-0 rounded-[14px] bg-gray-100" />
                        <div>
                            <div className="h-6 w-16 rounded bg-gray-100" />
                            <div className="mt-2 h-3 w-24 rounded bg-gray-100" />
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    if (hasError) {
        return <LoadError what="the figures" onRetry={retryDashboard} />;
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
                const route = kpi.failed ? null : ROUTES[kpi.key];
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
                        key={kpi.key}
                        onClick={handleClick}
                        onKeyDown={handleKeyDown}
                        role={isClickable ? 'button' : undefined}
                        tabIndex={isClickable ? 0 : undefined}
                        style={{ '--i': idx } as React.CSSProperties}
                        className={`ui-stat ui-rise outline-none ${
                            isClickable
                                ? 'cursor-pointer focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500'
                                : ''
                        }`}
                    >
                        <span className="ui-kpi-icon">
                            <KpiIcon size={20} aria-hidden="true" />
                        </span>
                        <div className="flex w-full min-w-0 flex-col-reverse gap-0.5 sm:flex-1">
                            <p className="text-xs text-ink-faint">{kpi.basis}</p>
                            {kpi.failed ? (
                                <div role="alert" className="flex flex-wrap items-center gap-x-2 text-sm text-ink-soft">
                                    Couldn&apos;t load
                                    <button
                                        type="button"
                                        onClick={retryDashboard}
                                        aria-label={`Retry ${kpi.displayTitle}`}
                                        className="cursor-pointer rounded font-medium text-emerald-700 underline hover:text-emerald-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                                    >
                                        Retry
                                    </button>
                                </div>
                            ) : (
                            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                                <h3 className={`font-semibold tracking-tight text-ink tabular-nums ${getValueFontSize(kpi.value)}`}>
                                    <CountUp value={kpi.value} />
                                </h3>
                                <span
                                    className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-medium tabular-nums ${isUp ? 'bg-accent-soft text-emerald-800' : 'bg-red-50 text-red-700'}`}
                                >
                                    <TrendIcon size={14} aria-hidden="true" />
                                    {kpi.growth}
                                </span>
                            </div>
                            )}
                            <p
                                className="text-xs font-medium text-ink-soft"
                                title={kpi.displayTitle !== kpi.label ? `Original metric: ${kpi.label}` : undefined}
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
