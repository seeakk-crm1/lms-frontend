import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ExternalLink,
  PhoneCall,
  PhoneOff,
  Sparkles,
  Tag,
  User,
  X,
} from 'lucide-react';
import { fetchGroupedSubstages, GroupedSubstages, LeadSubstage } from '../../services/substages.api';
import { saveCallOutcome, SaveCallOutcomePayload } from '../../services/calls.api';
import LOBModal from '../../pages/leads/components/LOBModal';
import LeadFormDrawer from '../../pages/leads/components/LeadFormDrawer';
import type { LeadListItem } from '../../types/lead.types';
import DialogFrame from '../common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';
import { stageTone } from '../../utils/stageTone';

interface CallOutcomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  callSessionId: string;
  leadId: string;
  leadName?: string;
  leadPhone?: string;
  sourceContext?: string;
  followUpId?: string;
  currentStageName?: string;
  currentSubstageName?: string;
  onSuccess?: (result: any) => void;
  onReturnToFollowUp?: () => void;
}

export const CallOutcomeModal: React.FC<CallOutcomeModalProps> = ({
  isOpen,
  onClose,
  callSessionId,
  leadId,
  leadName = 'Lead',
  leadPhone = '',
  sourceContext = 'ALL_LEADS',
  followUpId,
  currentStageName,
  currentSubstageName,
  onSuccess,
  onReturnToFollowUp,
}) => {
  const queryClient = useQueryClient();
  const [groupedSubstages, setGroupedSubstages] = useState<GroupedSubstages[]>([]);
  const [loadingSubstages, setLoadingSubstages] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form State
  const [connectionStatus, setConnectionStatus] = useState<'CONNECTED' | 'NOT_CONNECTED'>('CONNECTED');
  const [selectedSubstageId, setSelectedSubstageId] = useState<string | null>(null);
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [outcomeNotes, setOutcomeNotes] = useState('');
  const [callPriority, setCallPriority] = useState<'HIGH' | 'MEDIUM' | 'LOW'>('MEDIUM');
  const [followUpRequired, setFollowUpRequired] = useState(false);
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [nextFollowUpTime, setNextFollowUpTime] = useState('10:00');
  const [followUpDescription, setFollowUpDescription] = useState('');

  // LOB Entry Modal Interception State
  const [isLOBModalOpen, setIsLOBModalOpen] = useState(false);

  // LOB Exit Modal Interception State (Return from LOB)
  const [isLOBExitModalOpen, setIsLOBExitModalOpen] = useState(false);
  const [lobExitReason, setLobExitReason] = useState('');

  // Open Lead Drawer State
  const [isLeadDrawerOpen, setIsLeadDrawerOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      void loadSubstages();
      setSelectedSubstageId(null);
      setSelectedStageId(null);
      setErrorMsg(null);
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      setNextFollowUpDate(tomorrow.toISOString().split('T')[0]);
    }
  }, [isOpen]);

  const loadSubstages = async () => {
    setLoadingSubstages(true);
    try {
      const data = await fetchGroupedSubstages();
      setGroupedSubstages(data || []);
    } catch (err) {
      console.error('Failed to load lead stages and substages:', err);
      setErrorMsg('Failed to load configured lead stages. Please try again.');
    } finally {
      setLoadingSubstages(false);
    }
  };

  if (!isOpen) return null;

  // Check if current stage is an LOB stage based on metadata or stage name
  const isCurrentLOB = Boolean(
    (currentStageName || '').toLowerCase().includes('lob') ||
      groupedSubstages.find(
        (g) => g.name.toLowerCase() === (currentStageName || '').toLowerCase(),
      )?.isLOB,
  );

  // Construct minimal lead object for LeadFormDrawer
  const leadItemForDrawer = {
    id: leadId,
    name: leadName,
    phone: leadPhone,
    stage: currentStageName ? { id: '', name: currentStageName } : undefined,
    substage: currentSubstageName ? { id: '', name: currentSubstageName } : undefined,
  } as unknown as LeadListItem;

  const getTargetGroup = () => {
    return groupedSubstages.find((group) => {
      if (selectedSubstageId) {
        return group.substages.some((sub) => sub.id === selectedSubstageId);
      }
      return group.id === selectedStageId;
    });
  };

  const executeOutcomeSubmission = async (extraPayload?: {
    reasonId?: string;
    remarks?: string;
    lobExitReason?: string;
  }) => {
    setSubmitting(true);
    setErrorMsg(null);

    const targetGroup = getTargetGroup();

    const payload: SaveCallOutcomePayload = {
      callSessionId,
      connectionStatus,
      substageId: selectedSubstageId || undefined,
      targetStageId: selectedStageId || (targetGroup ? targetGroup.id : undefined),
      outcomeNotes: outcomeNotes.trim() || undefined,
      callPriority,
      followUpRequired,
      nextFollowUpDate: followUpRequired ? nextFollowUpDate : undefined,
      nextFollowUpTime: followUpRequired ? nextFollowUpTime : undefined,
      followUpDescription: followUpRequired ? followUpDescription || outcomeNotes : undefined,
      reasonId: extraPayload?.reasonId,
      lobReasonId: extraPayload?.reasonId,
      lobRemarks: extraPayload?.remarks,
      lobExitReason: extraPayload?.lobExitReason,
      lobReturnRemarks: extraPayload?.lobExitReason,
    };

    try {
      const res = await saveCallOutcome(leadId, payload);

      if (res?.lead) {
        queryClient.setQueryData(['lead', leadId], (prev: any) =>
          prev ? { ...prev, ...res.lead } : res.lead,
        );
        queryClient.setQueriesData({ queryKey: ['leads'] }, (prev: any) => {
          if (!prev || !prev.leads) return prev;
          return {
            ...prev,
            leads: prev.leads.map((l: any) => (l.id === leadId ? { ...l, ...res.lead } : l)),
          };
        });
      }

      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['leads'], refetchType: 'all' }),
        queryClient.invalidateQueries({ queryKey: ['lead', leadId], refetchType: 'all' }),
        queryClient.invalidateQueries({ queryKey: ['followups'], refetchType: 'all' }),
        queryClient.invalidateQueries({ queryKey: ['closed-leads'], refetchType: 'all' }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'], refetchType: 'all' }),
        queryClient.invalidateQueries({ queryKey: ['lob-analysis'], refetchType: 'all' }),
      ]);

      if (onSuccess) onSuccess(res);
      onClose();

      if (sourceContext === 'FOLLOW_UP_POPUP' && onReturnToFollowUp) {
        onReturnToFollowUp();
      }
    } catch (err: any) {
      console.error('Failed to save call outcome:', err);
      const msg = err.response?.data?.message || 'Failed to save call outcome. Please try again.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    // Check target stage classification when a substage or stage is selected
    const targetGroup = getTargetGroup();

    if (targetGroup) {
      // Case 1: Non-LOB -> LOB Entry
      if (!isCurrentLOB && targetGroup.isLOB) {
        setIsLOBModalOpen(true);
        return;
      }

      // Case 2: LOB -> Non-LOB Return
      if (isCurrentLOB && !targetGroup.isLOB) {
        setIsLOBExitModalOpen(true);
        return;
      }
    }

    void executeOutcomeSubmission();
  };

  const handleLOBConfirm = async ({ reasonId, remarks }: { reasonId: string; remarks: string }) => {
    setIsLOBModalOpen(false);
    await executeOutcomeSubmission({ reasonId, remarks });
  };

  const handleLOBCancel = () => {
    setIsLOBModalOpen(false);
    setErrorMsg('LOB stage change was not completed. Select a reason or choose another outcome.');
  };

  const handleLOBExitConfirm = async () => {
    if (!lobExitReason.trim()) return;
    setIsLOBExitModalOpen(false);
    await executeOutcomeSubmission({ lobExitReason: lobExitReason.trim() });
    setLobExitReason('');
  };

  const handleLOBExitCancel = () => {
    setIsLOBExitModalOpen(false);
    setLobExitReason('');
    setErrorMsg('LOB return was not completed. Select a return reason or choose another outcome.');
  };

  const hasAnySelection = Boolean(selectedSubstageId || selectedStageId);

  const content = (
    <>
      <DialogFrame
        labelledBy="call-outcome-modal-title"
        zIndex={OVERLAY_Z_INDEX.VIEW_DRAWER}
        className="max-w-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line bg-white px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="ui-kpi-icon">
              <PhoneCall className="h-6 w-6" />
            </div>
            <div>
              <h2 id="call-outcome-modal-title" className="text-base font-semibold text-ink">
                Call Outcome &amp; Lead Update
              </h2>
              <p className="text-xs text-ink-faint">
                Record the call result, update the lead stage, and continue the follow-up workflow.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsLeadDrawerOpen(true)}
              className="ui-btn ui-btn-secondary"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Lead</span>
            </button>

            <button aria-label="Close"
              type="button"
              onClick={onClose}
              className="ui-icon-btn h-8 w-8"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6 flex-1 text-ink">
          {/* Single Warning / Error Message Banner */}
          {errorMsg && (
            <div className="p-4 rounded-surface bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0 text-amber-700" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Lead Snapshot Pill */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-surface bg-canvas border border-line">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-brand/10 text-emerald-700 flex items-center justify-center font-medium text-xs">
                <User className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-ink">{leadName}</div>
                {leadPhone && <div className="text-xs text-ink-faint">{leadPhone}</div>}
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-ink-faint font-semibold">Current Status:</span>
              {currentStageName && (
                <span
                  className={`px-2.5 py-1 rounded-control font-semibold text-xs ${
                    isCurrentLOB ? 'bg-red-100 text-red-800' : 'bg-accent-soft text-emerald-800'
                  }`}
                >
                  {currentStageName}
                </span>
              )}
              {currentSubstageName && (
                <span className="px-2.5 py-1 rounded-control bg-gray-200 text-gray-700 font-medium text-xs">
                  {currentSubstageName}
                </span>
              )}
            </div>
          </div>

          {/* Section 1: Connection Status */}
          <div>
            <label className="ui-label block mb-2">
              1. Connection Status <span className="text-red-700">*</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConnectionStatus('CONNECTED')}
                className={`flex items-center gap-3.5 p-4 rounded-surface border-2 text-left transition-colors cursor-pointer ${
                  connectionStatus === 'CONNECTED'
                    ? 'border-emerald-500 bg-accent-faint ring-4 ring-emerald-500/10 '
                    : 'border-line bg-white hover:border-gray-300'
                }`}
              >
                <div
                  className={`p-2.5 rounded-control ${
                    connectionStatus === 'CONNECTED'
                      ? 'bg-brand text-white '
                      : 'bg-gray-100 text-ink-faint'
                  }`}
                >
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-semibold text-xs text-ink">Call Connected</div>
                  <div className="text-xs text-ink-soft">Spoke with lead successfully</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setConnectionStatus('NOT_CONNECTED')}
                className={`flex items-center gap-3.5 p-4 rounded-surface border-2 text-left transition-colors cursor-pointer ${
                  connectionStatus === 'NOT_CONNECTED'
                    ? 'border-red-500 bg-red-50/50 ring-4 ring-red-500/10 '
                    : 'border-line bg-white hover:border-gray-300'
                }`}
              >
                <div
                  className={`p-2.5 rounded-control ${
                    connectionStatus === 'NOT_CONNECTED'
                      ? 'bg-red-600 text-white '
                      : 'bg-gray-100 text-ink-faint'
                  }`}
                >
                  <PhoneOff className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-semibold text-xs text-ink">Not Connected</div>
                  <div className="text-xs text-ink-faint">No answer, busy, or switched off</div>
                </div>
              </button>
            </div>
          </div>

          {/* Section 2: Substage Selection Grouped by Main Stage */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="ui-label block">
                2. Select Substage / Lead Stage Transition
              </label>
              {hasAnySelection && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSubstageId(null);
                    setSelectedStageId(null);
                  }}
                  className="text-xs text-red-700 hover:underline font-semibold cursor-pointer"
                >
                  Clear Selection
                </button>
              )}
            </div>

            {loadingSubstages ? (
              <div className="p-6 text-center text-ink-faint text-xs font-semibold">Loading lead stages...</div>
            ) : groupedSubstages.length === 0 ? (
              <div className="p-4 rounded-surface bg-canvas border border-line text-xs text-ink-faint font-semibold">
                No active lead stages configured in Master Configuration.
              </div>
            ) : (
              <div className="space-y-3">
                {groupedSubstages.map((stageGroup) => {
                  const hasConfiguredSubstages = Array.isArray(stageGroup.substages) && stageGroup.substages.length > 0;

                  const filteredSubstages = hasConfiguredSubstages
                    ? stageGroup.substages.filter((sub) => {
                        if (!sub.connectionStatusRestriction) return true;
                        return sub.connectionStatusRestriction === connectionStatus;
                      })
                    : [];

                  const isDirectStageSelected = selectedStageId === stageGroup.id && !selectedSubstageId;

                  return (
                    <div
                      key={stageGroup.id}
                      className="p-4 rounded-surface bg-canvas border border-line transition-colors"
                    >
                      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: stageTone(stageGroup.color) }}
                          />
                          <span className="font-semibold text-xs text-ink">
                            {stageGroup.name}
                          </span>
                          {stageGroup.isLOB && (
                            <span className="px-2 py-0.5 rounded-control text-xs font-semibold bg-red-100 text-red-700">
                              LOB Stage
                            </span>
                          )}
                          {stageGroup.isApprovalRequired && (
                            <span className="px-2 py-0.5 rounded-control text-xs font-semibold bg-amber-100 text-amber-800">
                              Approval Required
                            </span>
                          )}
                          {stageGroup.isClosed && (
                            <span className="px-2 py-0.5 rounded-control text-xs font-semibold bg-accent-soft text-emerald-800">
                              Closed
                            </span>
                          )}
                        </div>

                        {!hasConfiguredSubstages && (
                          <span className="text-xs text-ink-faint">
                            Direct Stage
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {hasConfiguredSubstages ? (
                          filteredSubstages.length > 0 ? (
                            filteredSubstages.map((sub) => {
                              const isSelected = selectedSubstageId === sub.id;
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => {
                                    if (isSelected) {
                                      setSelectedSubstageId(null);
                                      setSelectedStageId(null);
                                    } else {
                                      setSelectedSubstageId(sub.id);
                                      setSelectedStageId(stageGroup.id);
                                    }
                                  }}
                                  className={`px-3.5 py-2 rounded-control text-xs font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer ${
                                    isSelected
                                      ? 'bg-brand text-white border-emerald-600 ring-2 ring-emerald-600/20'
                                      : 'bg-white text-gray-700 border-line hover:border-gray-300 hover:bg-accent-faint'
                                  }`}
                                >
                                  <Tag className="w-3.5 h-3.5 opacity-70" />
                                  <span>{sub.name}</span>
                                  {sub.outcomeCategory && (
                                    <span
                                      className={`text-xs px-1.5 py-0.5 rounded-md font-semibold ${
                                        sub.outcomeCategory === 'POSITIVE'
                                          ? 'bg-accent-soft text-emerald-800'
                                          : sub.outcomeCategory === 'NEGATIVE'
                                          ? 'bg-red-100 text-red-800'
                                          : 'bg-accent-soft text-emerald-800'
                                      }`}
                                    >
                                      {sub.outcomeCategory}
                                    </span>
                                  )}
                                </button>
                              );
                            })
                          ) : (
                            <div className="text-xs text-ink-faint italic py-1">
                              No substages matching &quot;{connectionStatus === 'CONNECTED' ? 'Call Connected' : 'Not Connected'}&quot;
                            </div>
                          )
                        ) : (
                          /* Direct Stage Chip for stages without substages (e.g. New) */
                          <button
                            type="button"
                            onClick={() => {
                              if (isDirectStageSelected) {
                                setSelectedStageId(null);
                              } else {
                                setSelectedSubstageId(null);
                                setSelectedStageId(stageGroup.id);
                              }
                            }}
                            className={`px-3.5 py-2 rounded-control text-xs font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer ${
                              isDirectStageSelected
                                ? 'bg-brand text-white border-emerald-600 ring-2 ring-emerald-600/20'
                                : 'bg-white text-gray-700 border-line hover:border-gray-300 hover:bg-accent-faint'
                            }`}
                          >
                            <Tag className="w-3.5 h-3.5 opacity-70" />
                            <span>{stageGroup.name}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 3: Call Priority & Outcome Notes */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-1">
              <label className="ui-label block mb-2">
                Call Priority
              </label>
              <div className="flex flex-col gap-2">
                {(['HIGH', 'MEDIUM', 'LOW'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setCallPriority(p)}
                    className={`px-3 py-2.5 rounded-control text-xs font-semibold border transition cursor-pointer text-center ${
                      callPriority === p
                        ? p === 'HIGH'
                          ? 'bg-red-50 border-red-500 text-red-700 '
                          : p === 'MEDIUM'
                          ? 'bg-accent-faint border-accent text-emerald-800 '
                          : 'bg-gray-100 border-gray-400 text-gray-700 '
                        : 'border-line text-ink-faint hover:border-gray-300'
                    }`}
                  >
                    {p} Priority
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="ui-label block mb-2">
                Outcome Remarks / Notes
              </label>
              <textarea
                value={outcomeNotes}
                onChange={(e) => setOutcomeNotes(e.target.value)}
                rows={3}
                placeholder="Enter key discussion details, customer interest level, or reason for no answer..."
                className="ui-input"
              />
            </div>
          </div>

          {/* Section 4: Next Follow-Up Schedule */}
          <div className="p-4 rounded-surface border border-line bg-canvas">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-700" />
                <span className="font-semibold text-xs text-ink">Schedule Next Follow-Up</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={followUpRequired}
                  onChange={(e) => setFollowUpRequired(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-colors peer-checked:bg-emerald-600"></div>
              </label>
            </div>

            {followUpRequired && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-line">
                <div>
                  <label className="ui-label block mb-1">Follow-Up Date</label>
                  <input
                    type="date"
                    value={nextFollowUpDate}
                    onChange={(e) => setNextFollowUpDate(e.target.value)}
                    className="ui-input"
                  />
                </div>
                <div>
                  <label className="ui-label block mb-1">Time</label>
                  <input
                    type="time"
                    value={nextFollowUpTime}
                    onChange={(e) => setNextFollowUpTime(e.target.value)}
                    className="ui-input"
                  />
                </div>
              </div>
            )}
          </div>
        </form>

        {/* Sticky Footer */}
        <div className="flex items-center justify-between border-t border-line bg-canvas px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs text-ink-soft hover:text-gray-900 transition-colors cursor-pointer"
          >
            Cancel / Close
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="ui-btn ui-btn-primary"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Saving Outcome...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Submit Outcome</span>
              </>
            )}
          </button>
        </div>
      </DialogFrame>

      {/* Non-LOB -> LOB Entry Modal Interception */}
      <LOBModal
        isOpen={isLOBModalOpen}
        isSubmitting={submitting}
        onClose={handleLOBCancel}
        onConfirm={handleLOBConfirm}
      />

      {/* LOB -> Non-LOB Exit/Return Modal Interception */}
      {isLOBExitModalOpen && (
        <DialogFrame
          labelledBy="call-outcome-modal-confirm-title"
          zIndex={OVERLAY_Z_INDEX.FORM_DRAWER}
          className="max-w-md p-6"
        >
          <h3 id="call-outcome-modal-confirm-title" className="text-lg font-semibold text-ink mb-1">Return From LOB</h3>
          <p className="text-xs text-ink-faint mb-4">
            Please enter the reason for returning this lead from Loss Of Business (LOB).
          </p>

          <label className="ui-label block mb-2">
            LOB Return Remark <span className="text-red-700">*</span>
          </label>
          <textarea
            value={lobExitReason}
            onChange={(e) => setLobExitReason(e.target.value)}
            rows={4}
            placeholder="e.g. Customer interested again after follow-up call..."
            className="ui-input"
          />

          <div className="mt-5 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleLOBExitCancel}
              className="ui-btn ui-btn-secondary"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={!lobExitReason.trim() || submitting}
              onClick={handleLOBExitConfirm}
              className="ui-btn ui-btn-primary"
            >
              Confirm LOB Return
            </button>
          </div>
        </DialogFrame>
      )}

      {/* Open Lead Form Drawer Layered Above Call Outcome */}
      <LeadFormDrawer
        isOpen={isLeadDrawerOpen}
        mode="edit"
        lead={leadItemForDrawer}
        onClose={() => setIsLeadDrawerOpen(false)}
      />
    </>
  );

  return content;
};
