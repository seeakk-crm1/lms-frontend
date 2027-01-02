import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import { useQuery } from '@tanstack/react-query';
import { 
  ArrowLeft, Activity, CheckCircle, XCircle, AlertCircle, Clock, 
  HelpCircle, ChevronDown, ChevronUp, Database, Calendar 
} from 'lucide-react';
import { getWorkflowRuns, getWorkflowById, WorkflowExecution } from '../../services/automation.api';
import { describeInactivity } from '../../utils/automationTrigger';

const ACTION_LABELS: Record<string, string> = {
  change_stage: 'Change Lead Stage',
  assign_user: 'Assign to User',
  create_followup: 'Create Follow-Up',
  add_remark: 'Add Remark',
  send_notification: 'Send In-App Notification',
  send_whatsapp_template: 'Send WhatsApp template',
};

// The actions as they were when the run started; the workflow may have been edited since
const getStepLabels = (run: WorkflowExecution): string[] => {
  try {
    return (JSON.parse(run.workflowSnapshot).actions || []).map((act: any) => ACTION_LABELS[act.actionType] || act.actionType);
  } catch (e) {
    return [];
  }
};

// "No activity for 2 hours": the limit as it was when the run started
const getTriggerText = (run: WorkflowExecution): string | null => {
  try {
    const { triggerType, triggerConfig } = JSON.parse(run.workflowSnapshot);
    return describeInactivity(triggerType, triggerConfig);
  } catch (e) {
    return null;
  }
};

// Not errors: the workflow did what it was told, or was stopped on purpose
const isReason = (status: string) => status === 'SKIPPED' || status === 'CANCELLED' || status === 'WAITING';

export const WorkflowRunsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);

  const { data: workflow } = useQuery({
    queryKey: ['automation-workflow', id],
    queryFn: () => getWorkflowById(id!),
    enabled: !!id,
  });

  const { data: runs = [], isLoading, error } = useQuery<WorkflowExecution[]>({
    queryKey: ['workflow-runs', id],
    queryFn: () => getWorkflowRuns(id!),
    enabled: !!id,
    refetchInterval: 5000, // Poll execution state logs every 5 seconds
  });

  const toggleExpand = (runId: string) => {
    setExpandedRunId(expandedRunId === runId ? null : runId);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">
          <CheckCircle className="h-3 w-3" /> Completed
        </span>;
      case 'FAILED':
        return <span className="ui-chip border-transparent bg-red-50 text-red-700">
          <XCircle className="h-3 w-3" /> Failed
        </span>;
      case 'PARTIALLY_FAILED':
        return <span className="ui-chip border-transparent bg-amber-50 text-amber-800">
          <AlertCircle className="h-3 w-3" /> Partially Failed
        </span>;
      case 'RUNNING':
        return <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">
          <Clock className="h-3 w-3 animate-spin" /> Running
        </span>;
      case 'SKIPPED':
        return <span className="ui-chip">
          Skipped
        </span>;
      case 'CANCELLED':
        return <span className="ui-chip">
          Cancelled
        </span>;
      case 'PENDING':
        return <span className="ui-chip border-transparent bg-amber-50 text-amber-800">
          Pending
        </span>;
      default:
        return <span className="ui-chip">
          {status}
        </span>;
    }
  };

  const getStepStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <span className="text-xs font-medium text-emerald-800">Success</span>;
      case 'FAILED':
        return <span className="text-xs font-medium text-red-700">Failed</span>;
      case 'WAITING':
        return <span className="text-xs font-medium text-amber-800">Waiting</span>;
      case 'RUNNING':
        return <span className="text-xs font-medium text-emerald-800">Running</span>;
      case 'SKIPPED':
        return <span className="text-xs font-medium text-ink-faint">Skipped</span>;
      case 'CANCELLED':
        return <span className="text-xs font-medium text-ink-faint">Cancelled</span>;
      case 'PENDING':
        return <span className="text-xs font-medium text-ink-faint">Not started</span>;
      default:
        return <span className="text-xs font-medium text-ink-faint">{status}</span>;
    }
  };

  const formatTime = (timeStr?: string) => {
    if (!timeStr) return '-';
    return new Date(timeStr).toLocaleString();
  };

  return (
    <DashboardLayout>
      <div className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar relative p-4 md:p-8">
        {isLoading ? (
          <div className="flex h-96 items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent"></div>
          </div>
        ) : error ? (
          <div className="rounded-control bg-red-50 p-6 text-red-700">
            <h3 className="ui-section-title">Error loading execution runs</h3>
            <p className="text-sm">Please retry or contact support.</p>
          </div>
        ) : (
          <div className="p-6 max-w-6xl mx-auto space-y-6">
            
            {/* Header */}
            <div className="flex items-center gap-4">
              <button 
                onClick={() => navigate('/settings/automations')}
                className="ui-icon-btn" aria-label="Back to automations"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div>
                <h1 className="ui-page-title flex items-center gap-2">
                  <Activity className="h-5 w-5 text-emerald-800" />
                  Execution Runs Log
                </h1>
                <p className="text-xs text-ink-faint mt-1">
                  Debug logs and execution timeline for workflow: <span className="font-medium text-gray-700">{workflow?.name}</span>
                </p>
              </div>
            </div>

            {/* Main Runs Table List */}
            {runs.length === 0 ? (
              <div className="rounded-control border border-dashed border-gray-300 bg-canvas py-12 text-center">
                <Database className="mx-auto h-12 w-12 text-gray-300 mb-3" />
                <h3 className="ui-section-title">No Runs Logged Yet</h3>
                <p className="text-sm text-ink-faint mt-1">
                  This workflow has not been triggered yet. Runs will appear here in real-time.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {runs.map((run) => {
                  const isExpanded = expandedRunId === run.id;
                  const stepLabels = getStepLabels(run);
                  const triggerText = getTriggerText(run);

                  return (
                    <div key={run.id} className="ui-surface overflow-hidden">
                      
                      {/* Run Row Header Summary */}
                      <div 
                        onClick={() => toggleExpand(run.id)}
                        className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-accent-faint transition-colors cursor-pointer select-none"
                      >
                        <div className="flex items-center gap-3">
                          {getStatusBadge(run.status)}
                          <div>
                            <span className="text-xs font-medium text-ink-soft font-mono">#{run.id.slice(-8)}</span>
                            <span className="text-xs text-ink-soft mx-2">•</span>
                            <span className="text-xs text-ink-soft font-medium">Triggered: {formatTime(run.createdAt)}</span>
                            {triggerText && <span className="ui-chip ml-2">{triggerText}</span>}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-xs font-medium text-ink-soft">
                            {run.actionExecutions?.length || 0} step{(run.actionExecutions?.length !== 1) ? 's' : ''}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4 text-ink-faint" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-ink-faint" />
                          )}
                        </div>
                      </div>

                      {/* Expanded Timeline Steps Details */}
                      {isExpanded && (
                        <div className="border-t border-line bg-canvas p-4 space-y-4">
                          <div className="flex items-center gap-2 text-xs font-medium text-ink-faint mb-2">
                            <Activity className="h-3.5 w-3.5" />
                            <span>Execution Steps Timeline</span>
                          </div>

                          {run.error && (
                            <p className={`text-xs max-w-xl ${isReason(run.status) ? 'text-ink-soft' : 'text-red-700'}`}>
                              <span className="font-medium">{isReason(run.status) ? 'Reason' : 'Error'}:</span> {run.error}
                            </p>
                          )}

                          {(!run.actionExecutions || run.actionExecutions.length === 0) ? (
                            <p className="text-xs text-ink-faint italic">No action steps logged for this run execution yet.</p>
                          ) : (
                            <div className="relative pl-6 border-l border-line ml-3 space-y-5">
                              {run.actionExecutions.map((step, idx) => (
                                <div key={step.id} className="relative">
                                  
                                  {/* Step Index indicator */}
                                  <span className="absolute -left-[31px] top-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-gray-200 border-2 border-white text-xs font-medium text-ink-soft">
                                    {idx + 1}
                                  </span>

                                  <div className="flex flex-col gap-1">
                                    <div className="flex flex-wrap items-center justify-between gap-4">
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs font-semibold text-ink">
                                          {stepLabels[step.position] || `Step ${step.position + 1}`}
                                        </span>
                                        {getStepStatusBadge(step.status)}
                                      </div>
                                      <div className="flex gap-2">
                                        <span className="text-xs text-ink-faint">
                                          Scheduled: {formatTime(step.scheduledAt)}
                                        </span>
                                      </div>
                                    </div>

                                    {step.error && (
                                      isReason(step.status) ? (
                                        <div className="text-xs text-ink-soft mt-1 max-w-xl">Reason: {step.error}</div>
                                      ) : (
                                        <div className="text-xs text-red-700 bg-red-50/50 p-2 rounded mt-1.5 font-mono max-w-xl">
                                          Error: {step.error}
                                        </div>
                                      )
                                    )}

                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                        </div>
                      )}

                    </div>
                  );
                })}
              </div>
            )}

          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default WorkflowRunsPage;
