import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { LeadStageTransitionDialogState } from '../../../hooks/useLeadStageTransition';
import LOBModal from './LOBModal';
import StageRulesTransitionModal from './StageRulesTransitionModal';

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
    <div className="fixed inset-0 z-[10500] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lob-return-title"
        className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
      >
        <h3 id="lob-return-title" className="text-lg font-black text-gray-900 mb-2">Return From LOB</h3>
        <p className="text-xs font-semibold text-gray-500 mb-4">
          Please enter the reason for returning this lead from LOB.
        </p>
        <label htmlFor="lob-return-remark" className="mb-2 block text-sm font-black text-gray-900">LOB Return Remark <span className="text-red-500">*</span></label>
        <textarea
          id="lob-return-remark"
          autoFocus={isStandalone}
          className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
          rows={4}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="e.g. Customer became interested after follow-up."
        />
        <div className="mt-4 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-2xl border border-gray-200 px-4 py-2.5 text-sm font-black text-gray-500 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!value.trim()}
            onClick={onConfirm}
            className="rounded-2xl bg-emerald-500 px-5 py-2.5 text-sm font-black text-white hover:bg-emerald-600 shadow-lg shadow-emerald-500/20 disabled:opacity-50"
          >
            Save & Continue
          </button>
        </div>
      </div>
    </div>,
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
