import React from 'react';
import { GitBranch } from 'lucide-react';
import type { LeadStageOption } from '../../../types/admin/lead-life-cycle/leadLifeCycle.types';

interface PreviewRow {
  fromStageId: string;
  toStageId: string;
  numberOfDays: number;
  expiryAction: 'AUTO_LOB' | 'WARN_AND_CHOOSE';
  warningDays: number;
  sortOrder: number;
}

interface Props {
  transitions: PreviewRow[];
  stageOptions: LeadStageOption[];
}

const TransitionPreview: React.FC<Props> = ({ transitions, stageOptions }) => {
  const stageMap = React.useMemo(
    () => new Map(stageOptions.map((stage) => [stage.id, stage.name])),
    [stageOptions],
  );

  if (transitions.length === 0) return null;

  return (
    <div className="rounded-surface border border-accent/40 bg-canvas px-4 py-3">
      <p className="text-xs font-medium text-emerald-800">Transition Preview</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {transitions
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((transition) => (
            <span
              key={`${transition.fromStageId}-${transition.toStageId}-${transition.sortOrder}`}
              className="ui-chip"
            >
              <GitBranch className="h-3.5 w-3.5" />
              {(stageMap.get(transition.fromStageId) || 'Unknown') + ' -> ' + (stageMap.get(transition.toStageId) || 'Unknown')}
              <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">{transition.numberOfDays}d</span>
              <span className="ui-chip">
                {transition.expiryAction === 'AUTO_LOB'
                  ? 'Auto move to LOB'
                  : `Warn ${transition.warningDays}d early + allow extension`}
              </span>
            </span>
          ))}
      </div>
    </div>
  );
};

export default React.memo(TransitionPreview);
