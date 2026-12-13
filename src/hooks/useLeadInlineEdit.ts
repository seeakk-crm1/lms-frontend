import { useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { MANDATORY_FOLLOWUP_QUERY_KEY } from '../constants/mandatoryFollowup.constants';
import type { LeadStageChangeRequest } from '../pages/leads/components/LeadStageChangeFlow';
import type { LeadListItem, LeadMetaOptions, LeadUpdatePayload } from '../types/lead.types';
import type { LeadInlineCellEdit } from '../pages/leads/components/LeadInlineCell';
import type { ColumnDefinition } from '../types/leadColumns.types';
import { getLeadById } from '../services/leads.api';
import useAuthStore from '../store/useAuthStore';
import { getLeadRequestErrorMessage, isFollowUpOverdue, parseMultiValue } from '../utils/leadInlineEdit';
import { isLobStageOption, isReopenTargetStage } from '../utils/leadStageTransition';
import { hasPermission } from '../utils/permissions';
import {
  removeLeadFromLists,
  useAssignLeadMutation,
  useChangeLeadStageMutation,
  useUpdateLeadMutation,
} from './useLeads';
import { OVERDUE_MANDATORY_QUERY_KEY } from './useOverdueMandatoryFollowUps';

const CLOSED_WON_NOTICE =
  'This lead is Closed Won, so its stage cannot be changed here. Someone with the permission to reopen closed leads can move it back into the pipeline.';
const REOPEN_OPTION = { value: 'reopen', label: 'Reopen…' };

const isClosedWon = (lead: LeadListItem) => !lead.isLOB && Boolean(lead.isClosed || lead.stage?.isClosed);

/** Stage moves started by dragging a pipeline card. */
export interface LeadStageMoves {
  canDrag: (lead: LeadListItem) => boolean;
  canMoveTo: (lead: LeadListItem, stageId: string) => boolean;
  moveTo: (lead: LeadListItem, stageId: string) => void;
}

const toMenuOptions = (items: Array<{ id: string; label: string; color?: string }> = []) =>
  items.map((item) => ({ value: item.id, label: item.label, color: item.color }));

const isLeadVisible = async (leadId: string): Promise<boolean> => {
  try {
    await getLeadById(leadId, { suppressErrorToast: true });
    return true;
  } catch (error: any) {
    return error?.response?.status !== 404;
  }
};

const cellKey = (leadId: string, columnKey: string) => `${leadId}:${columnKey}`;

interface UseLeadInlineEditOptions {
  meta?: LeadMetaOptions;
  /** Opens the lead form, used when a follow-up must be set first. */
  openLeadForm: (lead: LeadListItem) => void;
  /** Called just before a change is sent. */
  onSave?: () => void;
}

/** Inline changes of dropdown-type cells in All Leads. Uses the same endpoints as the lead form. */
export const useLeadInlineEdit = ({ meta, openLeadForm, onSave }: UseLeadInlineEditOptions) => {
  const queryClient = useQueryClient();
  const { mutateAsync: updateLead } = useUpdateLeadMutation({ callerShowsErrors: true });
  const { mutateAsync: assignLead } = useAssignLeadMutation({ callerShowsErrors: true });
  const { mutateAsync: changeStage } = useChangeLeadStageMutation({ callerShowsErrors: true });
  const [savingCells, setSavingCells] = useState<ReadonlySet<string>>(new Set());
  const canReopen = useAuthStore((state) => hasPermission(state.user, 'LEADS_REOPEN'));
  const [reopenRequest, setReopenRequest] = useState<{ lead: LeadListItem; stageId?: string } | null>(null);
  const [stageChange, setStageChange] = useState<{ lead: LeadListItem; stageId: string } | null>(null);

  const setSaving = useCallback((key: string, isSaving: boolean) => {
    setSavingCells((current) => {
      const next = new Set(current);
      if (isSaving) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);

  const save = useCallback(
    async (leadId: string, columnKey: string, request: () => Promise<unknown>) => {
      const key = cellKey(leadId, columnKey);
      setSaving(key, true);
      onSave?.();
      try {
        await request();
        [
          ['lead-remarks', leadId],
          ['followups'],
          ['custom-pipelines'],
          OVERDUE_MANDATORY_QUERY_KEY,
          MANDATORY_FOLLOWUP_QUERY_KEY,
          ['dashboard'],
        ].forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));
      } catch (error: any) {
        toast.error(getLeadRequestErrorMessage(error, 'Could not save the change. Please try again.'), {
          id: 'lead-save-error',
        });
        // The row may be out of date (changed, or no longer visible to this user).
        if ([404, 409].includes(error?.response?.status)) {
          void queryClient.invalidateQueries({ queryKey: ['leads'] });
        }
      } finally {
        setSaving(key, false);
      }
    },
    [onSave, queryClient, setSaving],
  );

  /** The server refuses every lead edit while the saved follow-up time has passed. */
  const requireCurrentFollowUp = useCallback(
    (lead: LeadListItem) => {
      if (!isFollowUpOverdue(lead.nextFollowUpAt)) return true;
      toast.error('Set the next follow-up first', { id: 'lead-follow-up-first' });
      openLeadForm(lead);
      return false;
    },
    [openLeadForm],
  );

  const saveField = useCallback(
    (lead: LeadListItem, columnKey: string, payload: LeadUpdatePayload) => {
      if (!requireCurrentFollowUp(lead)) return;
      void save(lead.id, columnKey, () => updateLead({ id: lead.id, payload }));
    },
    [requireCurrentFollowUp, save, updateLead],
  );

  const changeOwner = useCallback(
    async (leadId: string, assignedToId: string) => {
      try {
        await assignLead({ id: leadId, assignedToId });
      } catch (error: any) {
        // Assigning a lead out of the user's own scope is saved, but the server then answers 404 because the
        // user can no longer read it. The row just leaves the list. Any other 404 is a real failure.
        if (error?.response?.status !== 404 || (await isLeadVisible(leadId))) throw error;
        removeLeadFromLists(queryClient, leadId);
      }
    },
    [assignLead, queryClient],
  );

  const closeReopen = useCallback(() => setReopenRequest(null), []);

  const submitStageChange = (request: LeadStageChangeRequest) => {
    if (!stageChange) return;
    const { id } = stageChange.lead;
    setStageChange(null);
    void save(id, 'lead_stage', () =>
      request.kind === 'transition'
        ? changeStage({ id, payload: request.payload })
        : updateLead({ id, payload: request.payload }),
    );
  };

  /** The ▾ menu of a cell, or undefined when the column or lead cannot be changed inline. */
  const getCellEdit = useCallback(
    (lead: LeadListItem, column: ColumnDefinition): LeadInlineCellEdit | undefined => {
      if (!meta || lead.deletedAt) return undefined;
      const isSaving = savingCells.has(cellKey(lead.id, column.key));

      switch (column.key) {
        case 'lead_stage':
          if (isClosedWon(lead)) {
            return {
              options: [REOPEN_OPTION],
              notice: canReopen ? undefined : CLOSED_WON_NOTICE,
              isSaving: isSaving || stageChange?.lead.id === lead.id || reopenRequest?.lead.id === lead.id,
              onSelect: () => setReopenRequest({ lead }),
            };
          }
          return {
            options: toMenuOptions(meta.stages),
            value: lead.stageId || undefined,
            isSaving: isSaving || stageChange?.lead.id === lead.id,
            onSelect: (stageId) => {
              if (stageId === lead.stageId || !requireCurrentFollowUp(lead)) return;
              setStageChange({ lead, stageId });
            },
          };

        case 'assigned_to':
          if (!meta.canAssignOtherUsers) return undefined;
          return {
            options: toMenuOptions(meta.users),
            value: lead.assignedToId || undefined,
            isSaving,
            onSelect: (assignedToId) => {
              if (assignedToId === lead.assignedToId || !requireCurrentFollowUp(lead)) return;
              void save(lead.id, column.key, () => changeOwner(lead.id, assignedToId));
            },
          };

        case 'source':
          return {
            options: toMenuOptions(meta.sources),
            value: lead.sourceId || undefined,
            isSaving,
            onSelect: (sourceId) => {
              if (sourceId !== lead.sourceId) saveField(lead, column.key, { sourceId });
            },
          };

        case 'lead_lifecycle':
          return {
            options: toMenuOptions(meta.lifeCycles),
            value: lead.lifecycleId || undefined,
            isSaving,
            onSelect: (lifecycleId) => {
              if (lifecycleId !== lead.lifecycleId) saveField(lead, column.key, { lifecycleId });
            },
            onClear: () => saveField(lead, column.key, { lifecycleId: null }),
          };

        default: {
          const field = column.fieldId ? meta.dynamicFields.find((item) => item.id === column.fieldId) : undefined;
          if (!field || !['SELECT', 'RADIO', 'CHECKBOX'].includes(field.inputType)) return undefined;

          const savedValue = lead.dynamicValues?.find((entry) => entry.fieldId === field.id)?.value || '';
          const options = (field.options || []).map((option) => ({ value: option.value, label: option.value }));
          const saveValue = (value: string) =>
            saveField(lead, column.key, { dynamicValues: [{ fieldId: field.id, value }] });

          if (field.inputType === 'CHECKBOX') {
            const values = parseMultiValue(savedValue);
            // Saved values that are no longer options stay listed so they can be unticked.
            const retired = values.filter((value) => !options.some((option) => option.value === value));
            return {
              options: [...options, ...retired.map((value) => ({ value, label: value }))],
              multiple: {
                values,
                isRequired: field.isRequired,
                onApply: (next) => {
                  const isUnchanged = next.length === values.length && next.every((value) => values.includes(value));
                  if (!isUnchanged) saveValue(next.join(', '));
                },
              },
              isSaving,
            };
          }

          return {
            options,
            value: savedValue || undefined,
            isSaving,
            onSelect: (value) => {
              if (value !== savedValue) saveValue(value);
            },
            onClear: field.isRequired ? undefined : () => saveValue(''),
          };
        }
      }
    },
    [canReopen, changeOwner, meta, reopenRequest, requireCurrentFollowUp, save, saveField, savingCells, stageChange],
  );

  const stageMoves = useMemo<LeadStageMoves>(() => {
    const canMoveTo = (lead: LeadListItem, stageId: string) => {
      const target = meta?.stages.find((stage) => stage.id === stageId);
      if (!target || stageId === lead.stageId) return false;
      return !isClosedWon(lead) || isLobStageOption(target) || isReopenTargetStage(target);
    };

    return {
      canDrag: (lead) =>
        Boolean(meta) &&
        !lead.deletedAt &&
        lead.approvalState !== 'PENDING' &&
        !savingCells.has(cellKey(lead.id, 'lead_stage')) &&
        // One stage change is prepared at a time.
        !stageChange &&
        !reopenRequest,
      canMoveTo,
      moveTo: (lead, stageId) => {
        if (!canMoveTo(lead, stageId)) return;
        if (isClosedWon(lead)) {
          if (!canReopen) {
            toast.error(CLOSED_WON_NOTICE, { id: 'lead-closed-won' });
            return;
          }
          if (!isLobStageOption(meta?.stages.find((stage) => stage.id === stageId))) {
            setReopenRequest({ lead, stageId });
            return;
          }
        }
        if (requireCurrentFollowUp(lead)) setStageChange({ lead, stageId });
      },
    };
  }, [canReopen, meta, reopenRequest, requireCurrentFollowUp, savingCells, stageChange]);

  return {
    getCellEdit,
    stageMoves,
    stageChange,
    submitStageChange,
    cancelStageChange: () => setStageChange(null),
    reopenRequest,
    closeReopen,
  };
};
