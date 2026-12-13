import React, { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { useActiveLOBReasonOptions } from '../../../hooks/useActiveLOBReasonOptions';
import {
  useLeadStageTransition,
  type StageRuleAnswer,
  type StageTransitionValues,
} from '../../../hooks/useLeadStageTransition';
import { getLeadById } from '../../../services/leads.api';
import type { LeadListItem, LeadOption, LeadUpdatePayload } from '../../../types/lead.types';
import type { ChangeLeadStagePayload } from '../../../services/leads.api';
import { buildStageChangePayload, isLobStageOption, type LeadStageOption } from '../../../utils/leadStageTransition';
import { getLeadRequestErrorMessage } from '../../../utils/leadInlineEdit';
import LeadStageTransitionDialogs from './LeadStageTransitionDialogs';

export type LeadStageChangeRequest =
  | { kind: 'transition'; payload: ChangeLeadStagePayload }
  /** A lead without a stage gets its first one through the lead update, as in the lead form. */
  | { kind: 'first-stage'; payload: LeadUpdatePayload };

interface LeadStageChangeFlowProps {
  lead: LeadListItem;
  targetStageId: string;
  stageOptions: LeadStageOption[];
  lobReasons: LeadOption[];
  onSubmit: (request: LeadStageChangeRequest) => void;
  onCancel: () => void;
}

/**
 * Runs one stage change outside the lead form: asks for whatever the target stage needs, then hands over the
 * request to send. Mount it per change (with a `key`); it starts on mount.
 */
const LeadStageChangeFlow: React.FC<LeadStageChangeFlowProps> = ({
  lead,
  targetStageId,
  stageOptions,
  lobReasons,
  onSubmit,
  onCancel,
}) => {
  const queryClient = useQueryClient();
  const { options: lobReasonOptions } = useActiveLOBReasonOptions(true, lobReasons);
  const currentStageId = lead.stageId || '';
  const isEnteringLob = isLobStageOption(stageOptions.find((stage) => stage.id === targetStageId));
  const valuesRef = useRef<StageTransitionValues>({
    stageId: currentStageId,
    reasonId: lead.lobLogs?.[0]?.reasonId || '',
    remarks: lead.lobLogs?.[0]?.remarks || '',
  });

  const submit = async (answers: StageRuleAnswer[], rulesChecked: boolean) => {
    try {
      if (!rulesChecked && !(await transition.verifyStageRules(targetStageId))) return;
    } catch {
      toast.error('Could not verify stage rules. Try again.');
      onCancel();
      return;
    }

    const { reasonId, remarks, leadRemarks } = valuesRef.current;
    let nextFollowUpAt: string | undefined;
    if (isEnteringLob) {
      // Entering LOB clears the follow-up date unless it is sent; the lead form sends the saved one.
      try {
        const saved = await queryClient.fetchQuery<LeadListItem>({
          queryKey: ['lead', lead.id],
          queryFn: async () => (await getLeadById(lead.id, { suppressErrorToast: true })).data,
          staleTime: 0,
        });
        nextFollowUpAt = saved.nextFollowUpAt || undefined;
      } catch (error) {
        toast.error(getLeadRequestErrorMessage(error, 'Could not load the lead. Try again.'));
        onCancel();
        return;
      }
    }

    if (!currentStageId) {
      onSubmit({
        kind: 'first-stage',
        payload: {
          stageId: targetStageId,
          ...(isEnteringLob ? { reasonId, lobRemarks: remarks.trim() || null, nextFollowUpAt } : {}),
        },
      });
      return;
    }

    const isLeavingLob = transition.currentStageIsLob && !isEnteringLob;
    onSubmit({
      kind: 'transition',
      payload: buildStageChangePayload({
        isLeavingLob,
        stageId: targetStageId,
        // Saved LOB details belong to an earlier LOB entry, so they are sent only when entering LOB.
        reasonId: isEnteringLob ? reasonId : undefined,
        remarks: isLeavingLob ? leadRemarks : isEnteringLob ? remarks : undefined,
        nextFollowUpAt,
        stageRuleValues: answers,
      }),
    });
  };

  const transition = useLeadStageTransition({
    stageOptions,
    currentStageId,
    checkStageRules: true,
    suppressApiErrorToast: true,
    values: valuesRef.current,
    applyValues: (patch) => {
      valuesRef.current = { ...valuesRef.current, ...patch };
    },
    onReady: (answers, rulesChecked) => void submit(answers, rulesChecked),
    onCancel,
  });

  const hasStartedRef = useRef(false);
  useEffect(() => {
    if (hasStartedRef.current) return;
    hasStartedRef.current = true;
    transition.selectStage(targetStageId);
    // Starts once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <LeadStageTransitionDialogs
      dialogs={transition.dialogs}
      isSubmitting={false}
      initialReasonId={lead.lobLogs?.[0]?.reasonId || ''}
      initialRemarks={lead.lobLogs?.[0]?.remarks || ''}
      lobReasonOptions={lobReasonOptions}
      isStandalone
    />
  );
};

export default LeadStageChangeFlow;
