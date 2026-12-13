import { getLeadTransitionStageRules } from '../services/stageRule.api';
import type { ChangeLeadStagePayload } from '../services/leads.api';
import type { ListStageRulesResponse, StageRule } from '../types/stageRule.types';

export type LeadStageOption = {
  id: string;
  label: string;
  color?: string;
  isLOB?: boolean;
  isClosed?: boolean;
};

const normalizeStageName = (value?: string | null) => (value || '').toLowerCase().trim();

export const isLobStageOption = (option?: { label: string; isLOB?: boolean }) =>
  Boolean(option?.isLOB || normalizeStageName(option?.label) === 'lob');

/** Stages a Closed Won lead can be reopened into. */
export const isReopenTargetStage = (option: { label: string; isLOB?: boolean; isClosed?: boolean; isApprovalRequired?: boolean }) =>
  !option.isClosed && !isLobStageOption(option) && !option.isApprovalRequired;

export const loadStageTransitionRules = async (
  stageId: string,
  options?: { suppressErrorToast?: boolean },
): Promise<StageRule[]> => {
  const response = (await getLeadTransitionStageRules(stageId, options)) as ListStageRulesResponse;
  return response?.data || [];
};

/** Body of `PATCH /leads/:id/stage`. A return from LOB carries the remark only, never a LOB reason. */
export const buildStageChangePayload = ({
  isLeavingLob,
  reasonId,
  remarks,
  ...rest
}: ChangeLeadStagePayload & { isLeavingLob: boolean }): ChangeLeadStagePayload => ({
  ...rest,
  reasonId: isLeavingLob ? undefined : reasonId?.trim() || undefined,
  remarks: remarks?.trim() || undefined,
});
