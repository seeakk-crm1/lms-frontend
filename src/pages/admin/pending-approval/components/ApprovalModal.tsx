import React, { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { CheckCircle2, Clock3, History, ShieldAlert, X } from 'lucide-react';
import type { LeadApprovalAction, LeadApprovalListItem } from '../../../../types/lead.types';
import StatusBadge from './StatusBadge';
import { formatPhoneWithFlag } from '../../../../utils/phoneUtils';
import { formatCurrency, getWorkspaceCurrencySymbol } from '../../../../utils/currency';
import DialogFrame from '../../../../components/common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../../../constants/overlayZIndex';

interface ApprovalModalProps {
  approval: LeadApprovalListItem | null;
  isSubmitting: boolean;
  canAct: boolean;
  canApprove: boolean;
  canDeny: boolean;
  onClose: () => void;
  onSubmit: (payload: { action: LeadApprovalAction; comment: string; earnedRevenue?: number; checkNumber?: string }) => Promise<void> | void;
}

const ApprovalModal: React.FC<ApprovalModalProps> = ({
  approval,
  isSubmitting,
  canAct,
  canApprove,
  canDeny,
  onClose,
  onSubmit,
}) => {
  const [comment, setComment] = useState('');
  const [touched, setTouched] = useState(false);
  const [revenueInput, setRevenueInput] = useState('');
  const [revenueTouched, setRevenueTouched] = useState(false);
  const [checkNumberInput, setCheckNumberInput] = useState('');
  const [checkNumberTouched, setCheckNumberTouched] = useState(false);

  useEffect(() => {
    setComment(approval?.comment || '');
    setTouched(false);
    setRevenueInput('');
    setRevenueTouched(false);
    setCheckNumberInput('');
    setCheckNumberTouched(false);
  }, [approval]);

  const isOpen = Boolean(approval);
  const isPending = approval?.status === 'PENDING';
  const showActionButtons = Boolean(isPending && canAct);
  const hasError = touched && comment.trim().length === 0;

  const isClosedWonStage = Boolean(approval?.toStage?.isClosed && !approval?.toStage?.isLOB);
  const isRevenueRequired = isPending && isClosedWonStage;
  const parsedRevenue = parseFloat(revenueInput);
  const revenueError = isRevenueRequired && revenueTouched && (!revenueInput.trim() || Number.isNaN(parsedRevenue) || parsedRevenue <= 0);

  const isAdvancePayment = approval?.type === 'ADVANCE_PAYMENT';
  const isCheckNumberRequired = isPending && isAdvancePayment;
  const checkNumberError = isCheckNumberRequired && checkNumberTouched && !checkNumberInput.trim();

  if (!approval) {
    return null;
  }

  const stageRuleEntries =
    approval.requestData &&
    typeof approval.requestData === 'object' &&
    !Array.isArray(approval.requestData) &&
    Array.isArray((approval.requestData as Record<string, unknown>).stageRuleValues)
      ? ((approval.requestData as Record<string, unknown>).stageRuleValues as Array<{
          ruleName?: string;
          ruleId?: string;
          value?: string;
        }>)
      : [];

  const handleAction = async (action: LeadApprovalAction) => {
    setTouched(true);
    if (isRevenueRequired && action === 'APPROVE') {
      setRevenueTouched(true);
      if (!revenueInput.trim() || Number.isNaN(parsedRevenue) || parsedRevenue <= 0) {
        return;
      }
    }
    if (isCheckNumberRequired && action === 'APPROVE') {
      setCheckNumberTouched(true);
      if (!checkNumberInput.trim()) {
        return;
      }
    }
    if (!comment.trim()) return;

    await onSubmit({
      action,
      comment: comment.trim(),
      earnedRevenue:
        isRevenueRequired && action === 'APPROVE' ? Math.round(parsedRevenue * 100) / 100 : undefined,
      checkNumber:
        isCheckNumberRequired && action === 'APPROVE' ? checkNumberInput.trim() : undefined,
    });
  };

  return (
    <AnimatePresence>
      {isOpen ? (
        <DialogFrame
          labelledBy="lead-approval-modal-title"
          zIndex={OVERLAY_Z_INDEX.PAGE_MODAL}
          className="flex flex-col overflow-hidden sm:max-w-2xl"
        >
          {/* Fixed Header */}
          <div className="flex-shrink-0 border-b border-line p-4 sm:p-6 lg:p-8">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-surface bg-amber-50 text-amber-700 sm:h-12 sm:w-12">
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs text-ink-faint">
                    {isAdvancePayment ? 'Advance Payment Approval' : 'Lead Stage Approval'}
                  </p>
                  <h2 id="lead-approval-modal-title" className="text-xl font-semibold text-ink sm:text-2xl">
                    {isAdvancePayment ? 'Advance Payment Approval Required' : 'Lead Stage Approval Required'}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="ui-icon-btn h-8 w-8"
                aria-label="Close approval modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Single Scrollable Body */}
          <div className="flex-1 min-h-0 space-y-5 overflow-y-auto p-4 sm:space-y-6 sm:p-6 lg:p-8">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-surface border border-line bg-canvas p-4">
                <div className="text-xs text-ink-faint">Lead</div>
                <div className="mt-2 text-base font-semibold text-ink">{approval.lead?.name || 'Unknown lead'}</div>
                <div className="mt-1 text-sm text-ink-faint">
                  {approval.lead?.email || (approval.lead?.phone ? formatPhoneWithFlag(approval.lead.phone) : 'No contact details')}
                </div>
              </div>

              <div className="rounded-surface border border-line bg-canvas p-4">
                <div className="text-xs text-ink-faint">Status</div>
                <div className="mt-3">
                  <StatusBadge status={approval.status} />
                </div>
                <div className="mt-3 text-sm text-ink-faint">
                  Requested by {approval.requestedBy?.displayName || approval.requestedBy?.name || 'Unknown'}
                </div>
              </div>
            </div>

            {!isAdvancePayment ? (
              <div className="grid gap-3 ui-surface p-4 sm:grid-cols-2 md:grid-cols-3">
                <div>
                  <div className="text-xs text-ink-faint">From Stage</div>
                  <div className="mt-2 text-sm font-semibold text-ink">{approval.fromStage?.name || 'Unknown'}</div>
                </div>
                <div>
                  <div className="text-xs text-ink-faint">To Stage</div>
                  <div className="mt-2 text-sm font-semibold text-ink">{approval.toStage?.name || 'Unknown'}</div>
                </div>
                <div>
                  <div className="text-xs text-ink-faint">Approver</div>
                  <div className="mt-2 text-sm font-semibold text-ink">
                    {approval.assignedTo?.displayName || approval.assignedTo?.name || 'Open queue'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid gap-3 ui-surface p-4 sm:grid-cols-2 md:grid-cols-3">
                <div>
                  <div className="text-xs text-ink-faint">Advance Amount</div>
                  <div className="mt-2 text-sm font-semibold text-ink">
                    {formatCurrency((approval.requestData as any)?.amount)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-ink-faint">Payment Date</div>
                  <div className="mt-2 text-sm font-semibold text-ink">
                    {new Date((approval.requestData as any)?.paymentDate).toLocaleDateString()}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-ink-faint">Approver</div>
                  <div className="mt-2 text-sm font-semibold text-ink">
                    {approval.assignedTo?.displayName || approval.assignedTo?.name || 'Open queue'}
                  </div>
                </div>
                {(approval.requestData as any)?.remarks && (
                  <div className="sm:col-span-2 md:col-span-3 border-t border-gray-50 pt-2 mt-2">
                    <div className="text-xs text-ink-faint">Remarks</div>
                    <div className="mt-1 text-sm text-ink-soft font-semibold italic">
                      "{(approval.requestData as any).remarks}"
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* LOB Information Card */}
            {(() => {
              const lobReason =
                (approval as any).lob?.lobReason ||
                (approval as any).lob?.reason ||
                (approval.requestData as any)?.lobReason ||
                (approval.requestData as any)?.lobReasonName ||
                (approval.requestData as any)?.reasonName;

              const lobDescription =
                (approval as any).lob?.lobDescription ||
                (approval as any).lob?.description ||
                (approval.requestData as any)?.lobDescription ||
                (approval.requestData as any)?.lobRemarks ||
                (approval.requestData as any)?.remarks;

              const isLobStage = Boolean(approval.toStage?.isLOB || lobReason || lobDescription);

              if (!isLobStage) return null;

              return (
                <div className="rounded-surface border border-red-100 bg-red-50/40 p-4 sm:p-5">
                  <div className="text-xs font-semibold text-red-800">
                    LOB Information
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <div className="text-xs font-semibold text-red-700/80">
                        LOB Reason
                      </div>
                      <div className="mt-1 text-sm font-semibold text-ink">
                        {lobReason || 'Not provided for this approval request'}
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <div className="text-xs font-semibold text-red-700/80">
                        Description
                      </div>
                      <div className="mt-1 text-sm font-semibold text-ink whitespace-pre-wrap leading-relaxed">
                        {lobDescription || 'No description provided.'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {stageRuleEntries.length > 0 ? (
              <div className="rounded-surface border border-accent/30 bg-canvas p-4">
                <div className="text-xs font-semibold text-emerald-800">Submitted stage data</div>
                <ul className="mt-3 space-y-2">
                  {stageRuleEntries.map((entry, index) => (
                    <li key={`${entry.ruleId || index}`} className="text-sm text-ink">
                      <span className="font-semibold text-ink">{entry.ruleName || entry.ruleId || 'Field'}:</span>{' '}
                      <span className="font-semibold text-gray-700">{entry.value ?? '—'}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-surface border border-line bg-canvas p-4">
                <div className="flex items-center gap-2 text-xs text-ink-faint">
                  <Clock3 className="h-3.5 w-3.5" />
                  <span>Requested At</span>
                </div>
                <div className="mt-2 text-sm font-semibold text-ink">{new Date(approval.createdAt).toLocaleString()}</div>
              </div>
              <div className="rounded-surface border border-line bg-canvas p-4">
                <div className="flex items-center gap-2 text-xs text-ink-faint">
                  <History className="h-3.5 w-3.5" />
                  <span>Last Updated</span>
                </div>
                <div className="mt-2 text-sm font-semibold text-ink">{new Date(approval.updatedAt).toLocaleString()}</div>
              </div>
            </div>

            {(!isPending && ((approval.lead as any)?.generatedRevenue || (approval.lead as any)?.earnedRevenue)) ? (
              <div className="rounded-surface border border-accent/30 bg-canvas p-4">
                <div className="text-xs font-semibold text-emerald-800">Approved Closure Revenue</div>
                <div className="mt-2 text-lg font-semibold text-emerald-950">
                  {formatCurrency(
                    Number((approval.lead as any)?.totalAmount || (approval.lead as any)?.generatedRevenue || (approval.lead as any)?.earnedRevenue || 0)
                  )}
                </div>
              </div>
            ) : null}

            {isAdvancePayment && (approval.requestData as any)?.proofUrl && (
              <div className="rounded-surface border border-line p-4">
                <div className="text-xs text-ink-faint mb-2">Receipt Proof</div>
                <img
                  src={(approval.requestData as any).proofUrl}
                  alt="Proof"
                  className="max-h-48 rounded-control object-contain border border-line"
                />
              </div>
            )}

            {isClosedWonStage && isPending ? (
              <div>
                <label className="ui-label mb-2 block">
                  Earned Revenue ({getWorkspaceCurrencySymbol()}) <span className="text-red-700">*</span>
                </label>
                <input
                  type="text"
                  value={revenueInput}
                  onChange={(event) => {
                    const val = event.target.value;
                    if (/^\d*\.?\d*$/.test(val)) {
                      setRevenueInput(val);
                    }
                  }}
                  onBlur={() => setRevenueTouched(true)}
                  placeholder="Enter closed lead earned revenue (e.g., 1500.00)"
                  className={`w-full rounded-control border bg-white px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-faint ${
                    revenueError
                      ? 'border-red-300 ring-2 ring-red-100'
                      : 'border-line focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100'
                  }`}
                  aria-invalid={revenueError}
                />
                {revenueError ? (
                  <p className="mt-2 text-sm font-medium text-red-700">
                    Earned revenue is mandatory and must be a strictly positive decimal.
                  </p>
                ) : null}
              </div>
            ) : null}

            {isCheckNumberRequired ? (
              <div>
                <label className="ui-label mb-2 block">
                  Check Number <span className="text-red-700">*</span>
                </label>
                <input
                  type="text"
                  value={checkNumberInput}
                  onChange={(event) => setCheckNumberInput(event.target.value)}
                  onBlur={() => setCheckNumberTouched(true)}
                  placeholder="Enter the transaction or check number (Mandatory)"
                  className={`w-full rounded-control border bg-white px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-faint ${
                    checkNumberError
                      ? 'border-red-300 ring-2 ring-red-100'
                      : 'border-line focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100'
                  }`}
                  aria-invalid={checkNumberError}
                />
                {checkNumberError ? (
                  <p className="mt-2 text-sm font-medium text-red-700">
                    Check number is mandatory for approving advance payments.
                  </p>
                ) : null}
              </div>
            ) : null}

            <div>
              <label className="ui-label mb-2 block">
                Add Comment
              </label>
              <textarea
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                onBlur={() => setTouched(true)}
                placeholder="Explain the business reason behind this approval decision."
                className={`min-h-[140px] w-full rounded-control border bg-white px-3 py-2.5 text-sm text-ink outline-none transition-colors placeholder:text-ink-faint ${
                  hasError ? 'border-red-300 ring-2 ring-red-100' : 'border-line focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100'
                }`}
                aria-invalid={hasError}
              />
              {hasError ? (
                <p className="mt-2 text-sm font-medium text-red-700">A decision comment is required.</p>
              ) : null}
              {!showActionButtons && approval.comment ? (
                <p className="mt-2 text-sm text-ink-faint">This record has already been processed.</p>
              ) : null}
            </div>

            <div className="flex gap-3 rounded-surface border border-line bg-canvas p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-ink-faint" />
              <p className="text-xs font-medium leading-normal text-ink-soft">
                Comments are mandatory so the approval decision remains traceable in audit logs and lead activity history.
              </p>
            </div>
          </div>

          {/* Fixed Footer */}
          <div className="flex-shrink-0 border-t border-line bg-white p-4 sm:px-6 sm:py-5 lg:px-8">
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="ui-btn ui-btn-secondary order-3 flex-1 sm:order-1"
              >
                {showActionButtons ? 'Cancel' : 'Close'}
              </button>

              {showActionButtons ? (
                <>
                  {canDeny ? (
                    <button
                      type="button"
                      onClick={() => handleAction('DENY')}
                      disabled={isSubmitting}
                      className="ui-btn ui-btn-danger order-1 w-full sm:order-2 sm:flex-1"
                    >
                      {isSubmitting ? 'Processing…' : 'Deny'}
                    </button>
                  ) : null}
                  {canApprove ? (
                    <button
                      type="button"
                      onClick={() => handleAction('APPROVE')}
                      disabled={isSubmitting}
                      className="ui-btn ui-btn-primary order-2 w-full sm:order-3 sm:flex-1"
                    >
                      {isSubmitting ? 'Processing…' : 'Approve'}
                    </button>
                  ) : null}
                </>
              ) : null}
            </div>
          </div>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );
};

export default ApprovalModal;
