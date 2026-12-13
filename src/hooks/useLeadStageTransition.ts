import { useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import type { StageRule } from '../types/stageRule.types';
import { isLobStageOption, loadStageTransitionRules, type LeadStageOption } from '../utils/leadStageTransition';

export interface StageTransitionValues {
  stageId: string;
  /** LOB reason and LOB remarks. */
  reasonId: string;
  remarks: string;
  /** Remark entered when the lead returns from LOB. */
  leadRemarks?: string;
}

export type StageRuleAnswer = { ruleId: string; value: string };

interface UseLeadStageTransitionOptions {
  stageOptions: LeadStageOption[];
  /** Stage the lead is saved in. */
  currentStageId: string;
  /** Existing leads are checked against the target stage's rules; new leads are not. */
  checkStageRules: boolean;
  /** Keep the API client's own error toast out when rules fail to load, leaving only this hook's message. */
  suppressApiErrorToast?: boolean;
  /** Stage values as currently chosen (not necessarily saved). */
  values: StageTransitionValues;
  applyValues: (patch: Partial<StageTransitionValues>) => void;
  /**
   * Every dialog for the chosen stage is complete. `rulesChecked` is false when the target stage's rules
   * still have to be verified with `verifyStageRules` before saving.
   */
  onReady?: (answers: StageRuleAnswer[], rulesChecked: boolean) => void;
  /** The user cancelled a dialog, or the stage rules could not be loaded. */
  onCancel?: () => void;
}

/**
 * Steps a lead goes through before its stage is saved: LOB reason, LOB return remark, stage rules.
 * Shared by the lead form and inline stage changes; render its `dialogs` with `LeadStageTransitionDialogs`.
 */
export const useLeadStageTransition = ({
  stageOptions,
  currentStageId,
  checkStageRules,
  suppressApiErrorToast = false,
  values,
  applyValues,
  onReady,
  onCancel,
}: UseLeadStageTransitionOptions) => {
  const [lobModalOpen, setLobModalOpen] = useState(false);
  const [lobExitModalOpen, setLobExitModalOpen] = useState(false);
  const [lobExitReason, setLobExitReason] = useState('');
  const [pendingStageId, setPendingStageId] = useState<string | null>(null);
  const [stageRulesModalOpen, setStageRulesModalOpen] = useState(false);
  const [stageRules, setStageRules] = useState<StageRule[]>([]);
  const [pendingTransitionStageId, setPendingTransitionStageId] = useState<string | null>(null);
  const [stageRuleAnswers, setStageRuleAnswers] = useState<StageRuleAnswer[]>([]);
  const revertValuesRef = useRef<Pick<StageTransitionValues, 'stageId' | 'reasonId' | 'remarks'> | null>(null);
  const stageIdBeforeLobRef = useRef('');

  const currentStageIsLob = isLobStageOption(stageOptions.find((stage) => stage.id === currentStageId));

  const loadRules = (stageId: string) =>
    loadStageTransitionRules(stageId, { suppressErrorToast: suppressApiErrorToast });

  const snapshotValues = () => {
    revertValuesRef.current = {
      stageId: values.stageId,
      reasonId: values.reasonId,
      remarks: values.remarks,
    };
  };

  const openStageRules = (stageId: string, rules: StageRule[]) => {
    setPendingTransitionStageId(stageId);
    setStageRules(rules);
    setStageRulesModalOpen(true);
  };

  const openLobReason = (stageId: string) => {
    setPendingStageId(stageId);
    setLobModalOpen(true);
  };

  const selectStage = (stageId: string) => {
    const nextStage = stageOptions.find((stage) => stage.id === stageId);
    const previousStage = stageOptions.find((stage) => stage.id === values.stageId);

    if (!isLobStageOption(previousStage) && isLobStageOption(nextStage)) {
      stageIdBeforeLobRef.current = values.stageId;
      snapshotValues();
      openLobReason(stageId);
      return;
    }

    if (currentStageIsLob && !isLobStageOption(nextStage)) {
      snapshotValues();
      setPendingStageId(stageId);
      setLobExitModalOpen(true);
      return;
    }

    if (checkStageRules && currentStageId && stageId !== currentStageId) {
      void (async () => {
        setStageRuleAnswers([]);
        try {
          const rules = await loadRules(stageId);
          if (rules.length > 0) {
            snapshotValues();
            openStageRules(stageId, rules);
            return;
          }
        } catch {
          toast.error('Could not load stage rules for this transition.');
          onCancel?.();
          return;
        }
        applyValues({ stageId });
        setStageRuleAnswers([]);
        onReady?.([], true);
      })();
      return;
    }

    applyValues({ stageId });
    setStageRuleAnswers([]);
    onReady?.([], true);
  };

  const confirmLobReason = ({ reasonId, remarks }: { reasonId: string; remarks: string }) => {
    const lobTarget = pendingStageId;
    applyValues({ ...(lobTarget ? { stageId: lobTarget } : {}), reasonId, remarks });
    setLobModalOpen(false);
    setPendingStageId(null);

    if (!lobTarget || !checkStageRules) return;
    void (async () => {
      try {
        const rules = await loadRules(lobTarget);
        if (rules.length > 0) {
          revertValuesRef.current = { stageId: stageIdBeforeLobRef.current, reasonId: '', remarks: '' };
          openStageRules(lobTarget, rules);
          return;
        }
      } catch {
        toast.error('Could not load stage rules for this transition.');
        onCancel?.();
        return;
      }
      onReady?.([], true);
    })();
  };

  const cancelLobReason = () => {
    setPendingStageId(null);
    setLobModalOpen(false);
    onCancel?.();
  };

  const confirmLobExit = () => {
    const remark = lobExitReason.trim();
    if (!pendingStageId || !remark) return;
    applyValues({ stageId: pendingStageId, leadRemarks: remark });
    setLobExitReason('');
    setLobExitModalOpen(false);
    setPendingStageId(null);
    revertValuesRef.current = null;
    console.log('[Diagnostic] Popup Closed', { popup: 'LOBExitReasonModal' });
    onReady?.([], false);
  };

  const cancelLobExit = () => {
    if (revertValuesRef.current) {
      applyValues(revertValuesRef.current);
      revertValuesRef.current = null;
    }
    setLobExitReason('');
    setLobExitModalOpen(false);
    setPendingStageId(null);
    console.log('[Diagnostic] Popup Closed', { popup: 'LOBExitReasonModal' });
    onCancel?.();
  };

  const confirmStageRules = (answers: StageRuleAnswer[]) => {
    if (!pendingTransitionStageId) return;
    applyValues({ stageId: pendingTransitionStageId });
    setStageRuleAnswers(answers);
    setStageRulesModalOpen(false);
    setPendingTransitionStageId(null);
    setStageRules([]);
    revertValuesRef.current = null;
    onReady?.(answers, true);
  };

  const resetStageRules = () => {
    setStageRulesModalOpen(false);
    setPendingTransitionStageId(null);
    setStageRules([]);
    setStageRuleAnswers([]);
    revertValuesRef.current = null;
  };

  const cancelStageRules = () => {
    if (revertValuesRef.current) applyValues(revertValuesRef.current);
    resetStageRules();
    onCancel?.();
  };

  /** Last check before saving. Opens the rules dialog and returns false when answers are still missing. */
  const verifyStageRules = async (stageId: string): Promise<boolean> => {
    const rules = await loadRules(stageId);
    if (rules.length === 0 || stageRuleAnswers.length > 0) return true;
    revertValuesRef.current = { stageId: currentStageId, reasonId: values.reasonId, remarks: values.remarks };
    openStageRules(stageId, rules);
    return false;
  };

  return {
    currentStageIsLob,
    stageRuleAnswers,
    selectStage,
    openLobReason,
    verifyStageRules,
    resetStageRules,
    /** True while a stage choice is in progress, so the form must not be re-filled from the server. */
    isInProgress: () => Boolean(revertValuesRef.current || pendingStageId || pendingTransitionStageId),
    dialogs: {
      lobModalOpen,
      confirmLobReason,
      cancelLobReason,
      lobExitModalOpen,
      lobExitReason,
      setLobExitReason,
      confirmLobExit,
      cancelLobExit,
      stageRulesModalOpen,
      stageRules,
      confirmStageRules,
      cancelStageRules,
    },
  };
};

export type LeadStageTransitionDialogState = ReturnType<typeof useLeadStageTransition>['dialogs'];
