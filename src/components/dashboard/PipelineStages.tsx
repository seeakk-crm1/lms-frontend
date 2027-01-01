import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Layers } from 'lucide-react';
import { LoadError, retryDashboard, useWidgetFailed } from './LoadError';
import useDashboardStore, { PipelineData } from '../../store/useDashboardStore';
import { useLeadStore } from '../../store/leadStore';
import useAuthStore from '../../store/useAuthStore';
import { hasAnyPermission } from '../../utils/permission.util';
import { stageTone } from '../../utils/stageTone';
import { toast } from 'react-hot-toast';

const PipelineStages: React.FC = () => {
    const navigate = useNavigate();
    const pipelineData = useDashboardStore((state) => state.pipelineData);
    const isLoading = useDashboardStore((state) => state.isLoading);
    const failed = useWidgetFailed('pipeline');
    const user = useAuthStore((state) => state.user);

    const canSeeLeads = hasAnyPermission(user?.permissions || [], [
        'LEADS_VIEW_ALL',
        'LEADS_VIEW_OWN',
        'LEADS_VIEW_TEAM',
    ]);

    const handleStageClick = (stage: PipelineData) => {
        if (!canSeeLeads) {
            toast.error('You do not have permission to view leads.');
            return;
        }

        const stageIdentifier = stage.id || stage.stageId || stage.name;
        useLeadStore.getState().setFilters({ stage: stageIdentifier });
        navigate(`/leads?stageId=${encodeURIComponent(stageIdentifier)}`, {
            state: { stageId: stageIdentifier }
        });
    };

    if (isLoading) {
        return (
            <div className="ui-surface p-4 flex flex-col h-[420px]">
                <div className="mb-4">
                    <div className="h-6 w-1/2 bg-gray-100 rounded-control animate-pulse mb-2"></div>
                    <div className="h-4 w-3/4 bg-gray-50 rounded-control animate-pulse"></div>
                </div>
                <div className="flex-1 flex flex-col justify-center gap-6">
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="flex flex-col gap-2">
                            <div className="flex justify-between items-end">
                                <div className="h-4 w-32 bg-gray-100 rounded animate-pulse"></div>
                                <div className="h-4 w-12 bg-gray-50 rounded animate-pulse"></div>
                            </div>
                            <div className="w-full h-3 bg-gray-50 rounded-full animate-pulse"></div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div
            style={{ '--i': 3 } as React.CSSProperties}
            className="ui-rise ui-surface ui-lift p-4 flex flex-col h-[420px]"
        >
            <div className="mb-4">
                <div className="flex items-center gap-3">
                    <span className="ui-icon-tile-soft"><Layers size={18} aria-hidden="true" /></span>
                    <div className="min-w-0">
                        <h3 className="ui-section-title">Pipeline Stages</h3>
                        <p className="ui-hint">Lead stage distribution and funnels</p>
                    </div>
                </div>
            </div>
            {failed ? (
                <LoadError what="the pipeline" onRetry={retryDashboard} className="flex-1" />
            ) : pipelineData.length === 0 ? (
                <div className="flex-1 flex items-center justify-center rounded-control bg-gray-50 px-4 text-center text-sm text-ink-soft">
                    No pipeline stages have lead data yet.
                </div>
            ) : (
            <div className="flex-1 flex flex-col overflow-y-auto px-2">
                <div className="flex flex-col gap-1">
                    {pipelineData.map((stage, idx) => (
                        <div
                            key={stage.id || stage.stageId || idx}
                            onClick={() => handleStageClick(stage)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleStageClick(stage);
                                }
                            }}
                            role="button"
                            tabIndex={0}
                            className="group cursor-pointer -mx-2 shrink-0 rounded-control p-2 outline-none transition-colors hover:bg-white/80 focus-visible:ring-2 focus-visible:ring-emerald-500"
                        >
                            <div className="flex justify-between items-baseline gap-3 mb-1.5">
                                <span className="truncate text-sm text-ink">{stage.name}</span>
                                <span className="shrink-0 text-sm text-ink-soft tabular-nums">{stage.count} Leads</span>
                            </div>
                            <div className="w-full h-2 bg-emerald-900/8 rounded-full overflow-hidden">
                                <div
                                    className="h-full origin-left animate-grow rounded-full"
                                    style={{ width: `${stage.percent}%`, backgroundColor: stageTone(stage.color) }}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
            )}
        </div>
    );
};

export default PipelineStages;
