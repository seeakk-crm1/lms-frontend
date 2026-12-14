import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { LeadStageTransitionDialogState } from '../../../hooks/useLeadStageTransition';
import LOBModal from './LOBModal';
import StageRulesTransitionModal from './StageRulesTransitionModal';
import DialogFrame from '../../../components/common/DialogFrame';

interface LeadStageTransitionDialogsProps {
  dialogs: LeadStageTransitionDialogState;
  isSubmitting: boolean;
  initialReasonId: string;
  initialRemarks: string;
  lobReasonOptions: Array<{ value: string; label: string }>;
  /** Set when no drawer is open behind the dialogs (the drawer handles Escape itself). */
  isStandalone?: boolean;
}

const LobReturnRemarkModal: React.FC<{
  value: string;
  onChange: (value: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
  isStandalone: boolean;
}> = ({ value, onChange, onCancel, onConfirm, isStandalone }) => {
  useEffect(() => {
    if (!isStandalone) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onCancel();
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isStandalone, onCancel]);

  return createPortal(
    <DialogFrame
      labelledBy="lob-return-title"
      className="max-w-md p-6"
    >
      <h3 id="lob-return-title" className="text-lg font-semibold text-ink mb-2">Return From LOB</h3>
      <p className="text-xs text-ink-faint mb-4">
        Please enter the reason for returning this lead from LOB.
      </p>
      <label htmlFor="lob-return-remark" className="ui-label mb-2 block">LOB Return Remark <span className="text-red-700">*</span></label>
      <textarea
        id="lob-return-remark"
        autoFocus={isStandalone}
        className="ui-input"
        rows={4}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="e.g. Customer became interested after follow-up."
      />
      <div className="mt-4 flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="ui-btn ui-btn-secondary"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!value.trim()}
          onClick={onConfirm}
          className="ui-btn ui-btn-primary"
        >
          Save & Continue
        </button>
      </div>
    </DialogFrame>,
    document.body,
  );
};

/** The dialogs of `useLeadStageTransition`: LOB reason, return from LOB, and stage rules. */
const LeadStageTransitionDialogs: React.FC<LeadStageTransitionDialogsProps> = ({
  dialogs,
  isSubmitting,
  initialReasonId,
  initialRemarks,
  lobReasonOptions,
  isStandalone = false,
}) => (
  <>
    <LOBModal
      isOpen={dialogs.lobModalOpen}
      isSubmitting={isSubmitting}
      initialReasonId={initialReasonId}
      initialRemarks={initialRemarks}
      lobReasonOptions={lobReasonOptions}
      onClose={dialogs.cancelLobReason}
      onConfirm={dialogs.confirmLobReason}
    />

    {dialogs.lobExitModalOpen && typeof document !== 'undefined' ? (
      <LobReturnRemarkModal
        value={dialogs.lobExitReason}
        onChange={dialogs.setLobExitReason}
        onCancel={dialogs.cancelLobExit}
        onConfirm={dialogs.confirmLobExit}
        isStandalone={isStandalone}
      />
    ) : null}

    <StageRulesTransitionModal
      isOpen={dialogs.stageRulesModalOpen}
      rules={dialogs.stageRules}
      isSubmitting={isSubmitting}
      onClose={dialogs.cancelStageRules}
      onConfirm={dialogs.confirmStageRules}
    />
  </>
);

export default LeadStageTransitionDialogs;
