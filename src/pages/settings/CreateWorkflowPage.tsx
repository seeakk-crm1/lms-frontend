import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  ArrowLeft, Plus, Trash2, HelpCircle, Save, Info, AlertTriangle, 
  ChevronRight, Calendar, User, CheckCircle2, Circle
} from 'lucide-react';
import { 
  getAutomationMeta, 
  createWorkflow, 
  updateWorkflow, 
  getWorkflowById,
  AutomationMeta,
  WorkflowAction
} from '../../services/automation.api';
import toast from 'react-hot-toast';
import useAuthStore from '../../store/useAuthStore';
import { hasAnyPermission, hasPermission } from '../../utils/permissions';
import WhatsAppTemplateStep from '../../components/whatsapp/WhatsAppTemplateStep';
import { WHATSAPP_MESSAGE_TEMPLATES_KEY, type WhatsAppMessageTemplates } from '../../services/whatsappAutomation.api';
import { canRunOnClosedWon, getWhatsAppStepError, WHATSAPP_STEP } from '../../utils/whatsappTemplateStep';
import { INACTIVITY_TRIGGER, INACTIVITY_UNITS, getInactivityError } from '../../utils/automationTrigger';

// ----------------------------------------------------------------------
// HELPER CONSTANTS
// ----------------------------------------------------------------------

const TRIGGERS = [
  { id: 'lead.created', label: 'When a lead is created' },
  { id: 'lead.stage_changed', label: 'When lead stage is changed' },
  { id: 'lead.source_changed', label: 'When lead source is changed' },
  { id: 'meta.lead_resolved', label: 'When a Meta Lead submission is resolved to a CRM lead' },
  { id: INACTIVITY_TRIGGER, label: 'Lead has no activity for…' },
];

// No phone provider sends these yet, so they are not offered (INT-4). A workflow that already uses one still shows it.
const HIDDEN_TRIGGERS = [
  { id: 'telephony.incoming_received', label: 'When an incoming call is received (not available yet)' },
  { id: 'telephony.incoming_missed', label: 'When an incoming call is missed (not available yet)' },
];

const FIELDS = [
  { id: 'name', label: 'Lead Name', type: 'STRING' },
  { id: 'phone', label: 'Mobile', type: 'STRING' },
  { id: 'email', label: 'Email', type: 'STRING' },
  { id: 'stageId', label: 'Lead Stage', type: 'SELECT', provider: 'stages' },
  { id: 'previousStageId', label: 'Previous Stage', type: 'SELECT', provider: 'stages' },
  { id: 'newStageId', label: 'New Stage', type: 'SELECT', provider: 'stages' },
  { id: 'sourceId', label: 'Lead Source', type: 'SELECT', provider: 'sources' },
  { id: 'expectedRevenue', label: 'Expected Revenue', type: 'NUMBER' },
  { id: 'isClosed', label: 'Is Closed', type: 'BOOLEAN' },
  { id: 'isLOB', label: 'Is LOB', type: 'BOOLEAN' },
  { id: 'assignedToId', label: 'Assigned To', type: 'SELECT', provider: 'users' },
  { id: 'createdById', label: 'Created By', type: 'SELECT', provider: 'users' },
  { id: 'createdAt', label: 'Created Date', type: 'DATE' },
  { id: 'updatedAt', label: 'Updated Date', type: 'DATE' },
  { id: 'nextFollowUpAt', label: 'Next Follow-Up', type: 'DATE' },
  { id: 'lastRemark', label: 'Last Remark', type: 'STRING' },
  { id: 'hoursSinceLastActivity', label: 'Hours since last activity (when the trigger happens)', type: 'NUMBER' },
  { id: 'minutesSinceLastActivity', label: 'Minutes since last activity (when the trigger happens)', type: 'NUMBER' },
];

const ACTIONS = [
  { id: 'change_stage', label: 'Change Lead Stage' },
  { id: 'assign_user', label: 'Assign to User' },
  { id: 'create_followup', label: 'Create Follow-Up' },
  { id: 'add_remark', label: 'Add Remark' },
  { id: 'send_notification', label: 'Send In-App Notification' },
  { id: WHATSAPP_STEP, label: 'Send WhatsApp template' },
];

const OPERATORS_BY_TYPE: Record<string, string[]> = {
  STRING: ['Equals', 'Does Not Equal', 'Contains', 'Does Not Contain', 'Starts With', 'Ends With', 'Is Empty', 'Is Not Empty'],
  SELECT: ['Equals', 'Does Not Equal', 'Is Any Of', 'Is None Of', 'Is Empty', 'Is Not Empty'],
  NUMBER: ['Equals', 'Does Not Equal', 'Greater Than', 'Greater Than or Equal', 'Less Than', 'Less Than or Equal', 'Between', 'Is Empty', 'Is Not Empty'],
  BOOLEAN: ['Is True', 'Is False'],
  DATE: ['Is Before', 'Is After', 'Is On or Before', 'Is On or After', 'Between', 'Is Today', 'Is Yesterday', 'Is Tomorrow', 'Within Last X Days', 'Within Next X Days', 'Is Empty', 'Is Not Empty'],
};

// send_notification recipient: the lead's current assignee instead of a named user
const LEAD_ASSIGNEE = 'lead_assignee';

const IDLE_FIELDS = ['hoursSinceLastActivity', 'minutesSinceLastActivity'];
// A later step measures up to its own start
const STEP_FIELD_LABELS: Record<string, string> = {
  hoursSinceLastActivity: 'Hours since last activity (when this step runs)',
  minutesSinceLastActivity: 'Minutes since last activity (when this step runs)',
};
const usesIdleTime = (groups: ConditionGroup[]) => groups.some(group => group.rules.some(rule => IDLE_FIELDS.includes(rule.field)));

// These take a number of days, not a date (AUTO-14). The editor used to save a date, which never matched.
const DAY_COUNT_OPERATORS = ['Within Last X Days', 'Within Next X Days'];
// While typing, any number is kept; only a whole number from 1 can be saved
const isDayCount = (value: any) => /^-?\d*\.?\d*$/.test(String(value ?? ''));
const hasBadDayCount = (groups: ConditionGroup[]) => groups.some(group => group.rules.some(rule =>
  DAY_COUNT_OPERATORS.includes(rule.operator) && !/^[1-9]\d{0,4}$/.test(String(rule.value ?? ''))));
/** Changes the operator, and clears a value that the new one cannot use */
const setOperator = (rule: ConditionRule, operator: string) => {
  if (DAY_COUNT_OPERATORS.includes(rule.operator) !== DAY_COUNT_OPERATORS.includes(operator)) rule.value = '';
  rule.operator = operator;
};

const readRunIf = (raw?: string | null): { groups: ConditionGroup[]; unreadable: boolean } => {
  if (!raw) return { groups: [], unreadable: false };
  try {
    const groups = JSON.parse(raw);
    if (Array.isArray(groups) && groups.every(group => Array.isArray(group?.rules))) return { groups, unreadable: false };
  } catch (e) {}
  return { groups: [], unreadable: true };
};

const StepNote: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="rounded-control bg-amber-50 p-2 text-xs text-amber-800 flex gap-2">
    <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
    <span>{children}</span>
  </p>
);

// Types mapping frontend models
interface ConditionRule {
  field: string;
  operator: string;
  value: any;
}

interface ConditionGroup {
  rules: ConditionRule[];
}

export const CreateWorkflowPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEditMode = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const mayManageWhatsApp = hasPermission(user, 'SYSTEM_CONFIG');
  const mayActivate = hasAnyPermission(user, ['AUTOMATION_ACTIVATE', 'SYSTEM_CONFIG', 'SUPERADMIN', '*']);

  // ----------------------------------------------------------------------
  // COMPONENT STATE
  // ----------------------------------------------------------------------
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [triggerType, setTriggerType] = useState('lead.created');
  const [triggerConfig, setTriggerConfig] = useState<Record<string, any>>({});
  const [conditionGroups, setConditionGroups] = useState<ConditionGroup[]>([]);
  const [actions, setActions] = useState<WorkflowAction[]>([]);
  const [active, setActive] = useState(false);

  // ----------------------------------------------------------------------
  // API LOAD QUERIES
  // ----------------------------------------------------------------------
  const { data: meta } = useQuery<AutomationMeta>({
    queryKey: ['automation-meta'],
    queryFn: getAutomationMeta,
  });

  const { data: workflowData, isLoading: isLoadingWorkflow } = useQuery({
    queryKey: ['automation-workflow', id],
    queryFn: () => getWorkflowById(id!),
    enabled: isEditMode,
  });

  useEffect(() => {
    if (workflowData) {
      setName(workflowData.name);
      setDescription(workflowData.description || '');
      setTriggerType(workflowData.triggerType);
      setActive(workflowData.active);
      
      try {
        setTriggerConfig(JSON.parse(workflowData.triggerConfig || '{}'));
      } catch (e) {
        setTriggerConfig({});
      }

      try {
        setConditionGroups(JSON.parse(workflowData.conditionConfig || '[]'));
      } catch (e) {
        setConditionGroups([]);
      }

      const formattedActions = (workflowData.actions || []).map((act: any) => {
        let actionConfig: Record<string, any> = {};
        try {
          actionConfig = typeof act.actionConfig === 'string' ? JSON.parse(act.actionConfig) : act.actionConfig;
        } catch (e) {}
        // Older versions saved an empty "Run only if" here, which was never shown or checked
        const { runIfConfig: _misplaced, ...cleanConfig } = actionConfig || {};

        return {
          ...act,
          actionConfig: cleanConfig,
        };
      });
      setActions(formattedActions);
    }
  }, [workflowData]);

  // ----------------------------------------------------------------------
  // MUTATIONS
  // ----------------------------------------------------------------------
  const saveMutation = useMutation({
    mutationFn: (payload: any) => {
      if (isEditMode) {
        return updateWorkflow(id!, payload);
      }
      return createWorkflow(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automation-workflows'] });
      toast.success(isEditMode ? 'Workflow updated successfully' : 'Workflow created successfully');
      navigate('/settings/automations');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to save workflow');
    }
  });

  // ----------------------------------------------------------------------
  // RULE ACTIONS
  // ----------------------------------------------------------------------
  const addConditionGroup = () => {
    setConditionGroups([...conditionGroups, { rules: [{ field: 'name', operator: 'Equals', value: '' }] }]);
  };

  const removeConditionGroup = (groupIndex: number) => {
    setConditionGroups(conditionGroups.filter((_, idx) => idx !== groupIndex));
  };

  const addRule = (groupIndex: number) => {
    const updated = [...conditionGroups];
    updated[groupIndex].rules.push({ field: 'name', operator: 'Equals', value: '' });
    setConditionGroups(updated);
  };

  const removeRule = (groupIndex: number, ruleIndex: number) => {
    const updated = [...conditionGroups];
    updated[groupIndex].rules = updated[groupIndex].rules.filter((_, idx) => idx !== ruleIndex);
    if (updated[groupIndex].rules.length === 0) {
      removeConditionGroup(groupIndex);
    } else {
      setConditionGroups(updated);
    }
  };

  const updateRule = (groupIndex: number, ruleIndex: number, key: keyof ConditionRule, val: any) => {
    const updated = [...conditionGroups];
    const rule = updated[groupIndex].rules[ruleIndex];
    if (key === 'operator') setOperator(rule, val);
    else rule[key] = val;

    // Reset operator if field changes
    if (key === 'field') {
      const fieldDef = FIELDS.find(f => f.id === val);
      const operators = fieldDef ? OPERATORS_BY_TYPE[fieldDef.type] : [];
      rule.operator = operators[0] || 'Equals';
      rule.value = '';
    }

    setConditionGroups(updated);
  };

  // ----------------------------------------------------------------------
  // ACTIONS CHAIN SETUP
  // ----------------------------------------------------------------------
  const addActionStep = () => {
    const newAction: WorkflowAction = {
      actionType: 'change_stage',
      actionConfig: { stageId: '', remarks: '' },
      delaySeconds: 0,
    };
    setActions([...actions, newAction]);
  };

  const removeActionStep = (index: number) => {
    setActions(actions.filter((_, idx) => idx !== index));
  };

  const updateActionType = (index: number, type: string) => {
    const updated = [...actions];
    updated[index].actionType = type;
    
    // Setup default action configs
    if (type === 'change_stage') {
      updated[index].actionConfig = { stageId: '', remarks: '' };
    } else if (type === 'assign_user') {
      updated[index].actionConfig = { assignedToId: '' };
    } else if (type === 'create_followup') {
      updated[index].actionConfig = { type: 'CALL', delayMinutes: 1440, description: '' };
    } else if (type === 'add_remark') {
      updated[index].actionConfig = { remarks: '' };
    } else if (type === 'send_notification') {
      updated[index].actionConfig = { recipientId: '', title: '', message: '' };
    } else if (type === WHATSAPP_STEP) {
      updated[index].actionConfig = {};
    }

    setActions(updated);
  };

  const updateActionConfig = (index: number, key: string, val: any) => {
    const updated = [...actions];
    updated[index].actionConfig = {
      ...updated[index].actionConfig,
      [key]: val,
    };
    setActions(updated);
  };

  const updateActionRunIf = (index: number, runIfConfig: string | null) => {
    setActions(actions.map((act, idx) => (idx === index ? { ...act, runIfConfig } : act)));
  };

  const updateNotificationRecipient = (index: number, value: string) => {
    const updated = [...actions];
    const { recipientType: _previous, ...config } = updated[index].actionConfig;
    updated[index].actionConfig = value === LEAD_ASSIGNEE
      ? { ...config, recipientType: LEAD_ASSIGNEE, recipientId: '' }
      : { ...config, recipientId: value };
    setActions(updated);
  };

  const updateActionDelay = (index: number, value: number, unit: string) => {
    const updated = [...actions];
    let factor = 1;
    if (unit === 'minutes') factor = 60;
    else if (unit === 'hours') factor = 3600;
    else if (unit === 'days') factor = 86400;

    updated[index].delaySeconds = value * factor;
    setActions(updated);
  };

  const getActionDelayValues = (delaySeconds: number) => {
    if (!delaySeconds) return { value: 0, unit: 'seconds' };
    if (delaySeconds % 86400 === 0) return { value: delaySeconds / 86400, unit: 'days' };
    if (delaySeconds % 3600 === 0) return { value: delaySeconds / 3600, unit: 'hours' };
    if (delaySeconds % 60 === 0) return { value: delaySeconds / 60, unit: 'minutes' };
    return { value: delaySeconds, unit: 'seconds' };
  };

  // ----------------------------------------------------------------------
  // VALIDATION & SUBMIT
  // ----------------------------------------------------------------------
  const inactivityError = triggerType === INACTIVITY_TRIGGER ? getInactivityError(triggerConfig) : null;

  const handleSave = () => {
    if (!name.trim()) {
      toast.error('Workflow Name is required');
      return;
    }
    if (actions.length === 0) {
      toast.error('At least one action step is required');
      return;
    }
    if (inactivityError) {
      toast.error(`No activity for: ${inactivityError}`);
      return;
    }
    if (hasBadDayCount(conditionGroups) || actions.some(act => hasBadDayCount(readRunIf(act.runIfConfig).groups))) {
      toast.error('Enter a whole number of days (1 or more) in the "Within … X Days" conditions.');
      return;
    }

    const templates = queryClient.getQueryData<WhatsAppMessageTemplates>(WHATSAPP_MESSAGE_TEMPLATES_KEY)?.items;
    for (const { actionType, actionConfig } of actions) {
      const problem = actionType === WHATSAPP_STEP && mayManageWhatsApp && getWhatsAppStepError(
        actionConfig,
        templates?.find(({ name: templateName, language }) => templateName === actionConfig.templateName && language === actionConfig.language),
      );
      if (problem) {
        toast.error(problem);
        return;
      }
    }

    // Deep copy and map to strings for API compatibility
    const payload = {
      name,
      description,
      triggerType,
      triggerConfig,
      conditionConfig: conditionGroups,
      active,
      actions: actions.map(act => ({
        ...act,
        runIfConfig: readRunIf(act.runIfConfig).unreadable ? null : act.runIfConfig,
        actionConfig: act.actionConfig, // Sent as object, controller validator will validate it
      })),
    };

    saveMutation.mutate(payload);
  };

  // Build Progress checklist state
  const isNameDone = !!name.trim();
  const isTriggerDone = !!triggerType && !inactivityError;
  const isActionsDone = actions.length > 0;
  const isAllValid = isNameDone && isTriggerDone && isActionsDone;

  return (
    <DashboardLayout>
      <div className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar relative p-4 md:p-8">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row gap-6">
      
      {/* Left side: Main Editor */}
      <div className="flex-1 space-y-6">
        
        {/* Navigation & Header */}
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate('/settings/automations')}
            className="ui-icon-btn" aria-label="Back to automations"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="ui-page-title">
              {isEditMode ? `Edit Workflow: ${name}` : 'Create Workflow Automation'}
            </h1>
            <p className="text-xs text-ink-faint">Design your business automation flow card by card.</p>
          </div>
        </div>

        {/* Card 1: Meta Details */}
        <div className="ui-surface p-5 space-y-4">
          <h3 className="text-sm font-semibold text-ink border-b border-line pb-2">
            1. Workflow Details
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="ui-label block mb-1">Workflow Name</label>
              <input 
                type="text" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Auto assign Facebook Leads"
                className="ui-input"
              />
            </div>
            <div>
              <label className="ui-label block mb-1">Description (Optional)</label>
              <input 
                type="text" 
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Runs onFacebook lead source creation and maps supervisor"
                className="ui-input"
              />
            </div>
          </div>
          <div className="flex items-center gap-2 pt-2">
            <input 
              type="checkbox" 
              id="active" 
              checked={active}
              // Without the permission it can only be switched off, or back on before saving
              disabled={!mayActivate && !active && !workflowData?.active}
              onChange={(e) => setActive(e.target.checked)}
              className="accent-emerald-700 h-4 w-4 disabled:opacity-50"
            />
            <label htmlFor="active" className="text-sm text-gray-700 font-medium">Activate this workflow immediately</label>
          </div>
          {!mayActivate && !workflowData?.active && (
            <p className="text-xs text-ink-faint">Switching a workflow on needs the "Activate" permission. You can save it switched off.</p>
          )}
        </div>

        {/* Card 2: WHEN Trigger Event */}
        <div className="ui-surface p-5 space-y-4">
          <h3 className="text-sm font-semibold text-ink border-b border-line pb-2">
            2. WHEN (Trigger Event)
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="ui-label block mb-1">Choose Trigger Event</label>
              <select
                value={triggerType}
                onChange={(e) => {
                  setTriggerType(e.target.value);
                  setTriggerConfig(e.target.value === INACTIVITY_TRIGGER ? { amount: 2, unit: 'hours' } : {});
                }}
                className="ui-input"
              >
                {[...TRIGGERS, ...HIDDEN_TRIGGERS.filter(t => t.id === triggerType)].map(t => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>

            {/* Sub-config depending on selected trigger */}
            {triggerType === 'lead.stage_changed' && (
              <div>
                <label className="ui-label block mb-1">Enters Specific Stage</label>
                <select
                  value={triggerConfig.stageId || ''}
                  onChange={(e) => setTriggerConfig({ stageId: e.target.value })}
                  className="ui-input"
                >
                  <option value="">Any Stage Changes</option>
                  {meta?.stages.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            )}

            {triggerType === INACTIVITY_TRIGGER && (
              <div>
                <label htmlFor="inactivity-amount" className="ui-label block mb-1">No Activity For</label>
                <div className="flex gap-2">
                  <input
                    id="inactivity-amount"
                    type="number"
                    min={triggerConfig.unit === 'minutes' ? 10 : 1}
                    step={1}
                    value={triggerConfig.amount ?? ''}
                    onChange={(e) => setTriggerConfig({ ...triggerConfig, amount: e.target.value === '' ? '' : Number(e.target.value) })}
                    aria-invalid={!!inactivityError}
                    aria-describedby="inactivity-help"
                    className="ui-input w-24"
                  />
                  <select
                    aria-label="Unit of time"
                    value={triggerConfig.unit || 'hours'}
                    onChange={(e) => setTriggerConfig({ ...triggerConfig, unit: e.target.value })}
                    className="ui-input w-auto"
                  >
                    {INACTIVITY_UNITS.map(unit => <option key={unit} value={unit}>{unit}</option>)}
                  </select>
                </div>
                {inactivityError && <p role="alert" className="mt-1 text-xs text-red-700">{inactivityError}</p>}
              </div>
            )}
          </div>

          {triggerType === INACTIVITY_TRIGGER && (
            <div id="inactivity-help" className="text-xs text-ink-faint space-y-1">
              <p>Minimum 10 minutes. Checked every 5 minutes, so it can start up to about 5 minutes late.</p>
              <p>Runs once, and again only after new activity: a call, WhatsApp message, remark, stage change or follow-up. What automations do does not count.</p>
              <p>Only open leads that reach this time after the workflow is switched on. Leads already quiet for that long are left out.</p>
            </div>
          )}
        </div>

        {/* Card 3: IF Conditions */}
        <div className="ui-surface p-5 space-y-4">
          <div className="flex justify-between items-center border-b border-line pb-2">
            <h3 className="text-sm font-semibold text-ink">
              3. IF ({(() => {
                const total = conditionGroups.reduce((acc, curr) => acc + (curr.rules?.length || 0), 0);
                return `${total} condition${total !== 1 ? 's' : ''}`;
              })()})
            </h3>
            <button
              onClick={addConditionGroup}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:text-emerald-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add OR Group
            </button>
          </div>

          {conditionGroups.length === 0 ? (
            <p className="text-xs text-ink-faint italic">
              No conditions set. This workflow will always run when the trigger event fires.
            </p>
          ) : (
            <div className="space-y-4">
              {conditionGroups.map((group, gIdx) => (
                <div key={gIdx} className="rounded-control border border-line bg-canvas p-4 relative">
                  
                  {/* OR Group Header */}
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-xs font-medium text-ink-faint">
                      Condition Group {gIdx > 0 ? `(OR)` : ''}
                    </span>
                    <button
                      onClick={() => removeConditionGroup(gIdx)}
                      className="text-xs text-red-700 hover:text-red-700"
                    >
                      Remove Group
                    </button>
                  </div>

                  {/* Rules inside group */}
                  <div className="space-y-3">
                    {group.rules.map((rule, rIdx) => {
                      const currentField = FIELDS.find(f => f.id === rule.field);
                      const operators = currentField ? OPERATORS_BY_TYPE[currentField.type] : [];

                      // Limit previousStageId and newStageId to stage_changed trigger context
                      const visibleFields = FIELDS.filter(f => {
                        if (f.id === 'previousStageId' || f.id === 'newStageId') {
                          return triggerType === 'lead.stage_changed';
                        }
                        return true;
                      });

                      return (
                        <div key={rIdx} className="flex flex-wrap items-center gap-2">
                          {/* AND indicator */}
                          {rIdx > 0 && <span className="text-xs font-medium text-ink-faint px-1">AND</span>}

                          {/* Field Dropdown */}
                          <select
                            value={rule.field}
                            onChange={(e) => updateRule(gIdx, rIdx, 'field', e.target.value)}
                            className="ui-input w-auto"
                          >
                            {visibleFields.map(f => (
                              <option key={f.id} value={f.id}>{f.label}</option>
                            ))}
                          </select>

                          {/* Operator Dropdown */}
                          <select
                            value={rule.operator}
                            onChange={(e) => updateRule(gIdx, rIdx, 'operator', e.target.value)}
                            className="ui-input w-auto"
                          >
                            {operators.map(op => (
                              <option key={op} value={op}>{op}</option>
                            ))}
                          </select>

                          {/* Value input (depends on field data type and operator) */}
                          {!['Is Empty', 'Is Not Empty', 'Is True', 'Is False', 'Is Today', 'Is Yesterday', 'Is Tomorrow'].includes(rule.operator) && (
                            <>
                              {rule.operator === 'Between' ? (
                                <div className="inline-flex gap-1.5 items-center">
                                  <input
                                    type={currentField?.type === 'DATE' ? 'date' : 'number'}
                                    value={Array.isArray(rule.value) ? rule.value[0] || '' : ''}
                                    onChange={(e) => {
                                      const prev = Array.isArray(rule.value) ? rule.value : [];
                                      updateRule(gIdx, rIdx, 'value', [e.target.value, prev[1] || '']);
                                    }}
                                    placeholder="Min"
                                    className="ui-input w-24"
                                  />
                                  <span className="text-ink-faint font-medium">to</span>
                                  <input
                                    type={currentField?.type === 'DATE' ? 'date' : 'number'}
                                    value={Array.isArray(rule.value) ? rule.value[1] || '' : ''}
                                    onChange={(e) => {
                                      const prev = Array.isArray(rule.value) ? rule.value : [];
                                      updateRule(gIdx, rIdx, 'value', [prev[0] || '', e.target.value]);
                                    }}
                                    placeholder="Max"
                                    className="ui-input w-24"
                                  />
                                </div>
                              ) : ['Is Any Of', 'Is None Of'].includes(rule.operator) && currentField?.type === 'SELECT' ? (
                                <select
                                  multiple
                                  value={Array.isArray(rule.value) ? rule.value : (rule.value ? [rule.value] : [])}
                                  onChange={(e) => {
                                    const opts = Array.from(e.target.selectedOptions, option => option.value);
                                    updateRule(gIdx, rIdx, 'value', opts);
                                  }}
                                  className="ui-input min-w-[120px] w-auto"
                                >
                                  {currentField.provider === 'stages' && meta?.stages.map(s => (
                                    <option key={s.id} value={s.id}>{s.name}</option>
                                  ))}
                                  {currentField.provider === 'sources' && meta?.sources.map(s => (
                                    <option key={s.id} value={s.id}>{s.name}</option>
                                  ))}
                                  {currentField.provider === 'users' && meta?.users.map(u => (
                                    <option key={u.id} value={u.id}>{u.name}</option>
                                  ))}
                                </select>
                              ) : currentField?.type === 'SELECT' ? (
                                <select
                                  value={rule.value || ''}
                                  onChange={(e) => updateRule(gIdx, rIdx, 'value', e.target.value)}
                                  className="ui-input min-w-[120px] w-auto"
                                >
                                  <option value="">Select Option</option>
                                  {currentField.provider === 'stages' && meta?.stages.map(s => (
                                    <option key={s.id} value={s.id}>{s.name}</option>
                                  ))}
                                  {currentField.provider === 'sources' && meta?.sources.map(s => (
                                    <option key={s.id} value={s.id}>{s.name}</option>
                                  ))}
                                  {currentField.provider === 'users' && meta?.users.map(u => (
                                    <option key={u.id} value={u.id}>{u.name}</option>
                                  ))}
                                </select>
                              ) : DAY_COUNT_OPERATORS.includes(rule.operator) ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min={1}
                                    step={1}
                                    aria-label="Number of days"
                                    value={isDayCount(rule.value) ? rule.value : ''}
                                    onChange={(e) => updateRule(gIdx, rIdx, 'value', e.target.value)}
                                    placeholder="X"
                                    className="ui-input w-20"
                                  />
                                  <span className="text-xs text-ink-faint">days</span>
                                </span>
                              ) : currentField?.type === 'DATE' ? (
                                <input
                                  type="date"
                                  value={rule.value || ''}
                                  onChange={(e) => updateRule(gIdx, rIdx, 'value', e.target.value)}
                                  className="ui-input w-auto"
                                />
                              ) : currentField?.type === 'NUMBER' ? (
                                <input
                                  type="number"
                                  value={rule.value ?? ''}
                                  onChange={(e) => updateRule(gIdx, rIdx, 'value', e.target.value)}
                                  placeholder="0"
                                  className="ui-input w-20"
                                />
                              ) : (
                                <input
                                  type="text"
                                  value={rule.value || ''}
                                  onChange={(e) => updateRule(gIdx, rIdx, 'value', e.target.value)}
                                  placeholder="value..."
                                  className="ui-input w-auto"
                                />
                              )}
                            </>
                          )}

                          {/* Delete rule button */}
                          <button
                            onClick={() => removeRule(gIdx, rIdx)}
                            aria-label="Remove condition"
                            className="rounded p-1 hover:bg-gray-200 text-ink-faint hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add rule button */}
                  <button
                    onClick={() => addRule(gIdx)}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-ink-faint hover:text-emerald-700"
                  >
                    <Plus className="h-3 w-3" />
                    Add Condition (AND)
                  </button>

                </div>
              ))}
            </div>
          )}
          {usesIdleTime(conditionGroups) && (
            <p className="text-xs text-ink-faint">
              Time since last activity is checked only when the trigger happens. For "no activity for X time", choose "Lead has no activity for…" under WHEN.
            </p>
          )}
        </div>

        {/* Card 4: THEN Action Steps */}
        <div className="ui-surface p-5 space-y-4">
          <div className="flex justify-between items-center border-b border-line pb-2">
            <h3 className="text-sm font-semibold text-ink">
              4. THEN (Actions Chain Sequence)
            </h3>
            <button
              onClick={addActionStep}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:text-emerald-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Action Step
            </button>
          </div>

          {actions.length === 0 ? (
            <div className="rounded-control border border-dashed border-line p-8 text-center bg-canvas">
              <p className="text-xs text-ink-faint italic">
                No action steps added yet. Add at least one action step to save the workflow.
              </p>
              <button
                onClick={addActionStep}
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:text-emerald-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Action Step Now
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {actions.map((act, index) => {
                const delay = getActionDelayValues(act.delaySeconds);

                return (
                  <div key={index} className="rounded-control border border-line p-4 bg-white relative">
                    
                    {/* Action Step Header */}
                    <div className="flex justify-between items-center mb-4 pb-2 border-b border-line">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent-soft text-xs font-medium text-emerald-800">
                          {index + 1}
                        </span>
                        <select
                          value={act.actionType}
                          onChange={(e) => updateActionType(index, e.target.value)}
                          className="font-semibold text-ink bg-transparent border-none focus:outline-none focus:ring-0 p-0 text-sm cursor-pointer"
                        >
                          {ACTIONS.map(option => (
                            <option key={option.id} value={option.id} disabled={option.id === WHATSAPP_STEP && !mayManageWhatsApp && act.actionType !== WHATSAPP_STEP}>{option.label}</option>
                          ))}
                        </select>
                      </div>
                      <button
                        onClick={() => removeActionStep(index)}
                        className="text-xs text-red-700 hover:text-red-700 inline-flex items-center gap-0.5"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete Step
                      </button>
                    </div>

                    {/* Action Config Fields */}
                    <div className="space-y-4">
                      {act.actionType === 'change_stage' && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="ui-label block mb-1">Target Stage</label>
                            <select
                              value={act.actionConfig.stageId || ''}
                              onChange={(e) => updateActionConfig(index, 'stageId', e.target.value)}
                              className="ui-input"
                            >
                              <option value="">Select Stage</option>
                              {meta?.stages.map(s => (
                                <option key={s.id} value={s.id}>{s.name}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="ui-label block mb-1">Remarks</label>
                            <input
                              type="text"
                              value={act.actionConfig.remarks || ''}
                              onChange={(e) => updateActionConfig(index, 'remarks', e.target.value)}
                              placeholder="remarks variable template..."
                              className="ui-input"
                            />
                          </div>
                          {(() => {
                            const stage = meta?.stages.find(s => s.id === act.actionConfig.stageId);
                            if (!stage?.isLOB && !stage?.hasRequiredRules) return null;
                            return (
                              <div className="sm:col-span-2 space-y-2">
                                {stage.isLOB && (
                                  <StepNote>"{stage.name}" is a Loss of Business stage and needs a reason. A workflow cannot give one yet, so this step will fail.</StepNote>
                                )}
                                {stage.hasRequiredRules && (
                                  <StepNote>"{stage.name}" has required questions. A workflow cannot answer them yet, so this step will fail.</StepNote>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      {act.actionType === 'assign_user' && (
                        <div className="space-y-3">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <label className="ui-label block mb-1">Assignment Strategy</label>
                              <select
                                value={act.actionConfig.strategy || 'specific'}
                                onChange={(e) => {
                                  updateActionConfig(index, 'strategy', e.target.value);
                                  updateActionConfig(index, 'assignedToId', '');
                                  updateActionConfig(index, 'userIds', []);
                                }}
                                className="ui-input"
                              >
                                <option value="specific">Specific User</option>
                                <option value="round_robin">Round Robin Rotation</option>
                                <option value="least_assigned">Load Based (Least Assigned)</option>
                                <option value="random">Random Selection</option>
                              </select>
                            </div>

                            {(act.actionConfig.strategy === 'specific' || !act.actionConfig.strategy) ? (
                              <div>
                                <label className="ui-label block mb-1">Assign to User</label>
                                <select
                                  value={act.actionConfig.assignedToId || ''}
                                  onChange={(e) => updateActionConfig(index, 'assignedToId', e.target.value)}
                                  className="ui-input"
                                >
                                  <option value="">Select User</option>
                                  {meta?.users.map(u => (
                                    <option key={u.id} value={u.id}>{u.name}</option>
                                  ))}
                                </select>
                              </div>
                            ) : (
                              <div>
                                <label className="ui-label block mb-1">Eligible Users Pool (Multi-Select)</label>
                                <select
                                  multiple
                                  value={act.actionConfig.userIds || []}
                                  onChange={(e) => {
                                    const opts = Array.from(e.target.selectedOptions, option => option.value);
                                    updateActionConfig(index, 'userIds', opts);
                                  }}
                                  className="ui-input h-24"
                                >
                                  {meta?.users.map(u => (
                                    <option key={u.id} value={u.id}>{u.name}</option>
                                  ))}
                                </select>
                                <p className="text-xs text-ink-faint mt-1">Hold Cmd/Ctrl to select multiple users</p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {act.actionType === 'create_followup' && (
                        <div className="grid gap-3 sm:grid-cols-3">
                          <div>
                            <label className="ui-label block mb-1">Type</label>
                            <select
                              value={act.actionConfig.type || 'CALL'}
                              onChange={(e) => updateActionConfig(index, 'type', e.target.value)}
                              className="ui-input"
                            >
                              <option value="CALL">Call</option>
                              <option value="VISIT">Visit</option>
                              <option value="MEETING">Meeting</option>
                            </select>
                          </div>
                          <div>
                            <label className="ui-label block mb-1">Schedule Delay (Minutes)</label>
                            <input
                              type="number"
                              value={act.actionConfig.delayMinutes || ''}
                              onChange={(e) => updateActionConfig(index, 'delayMinutes', Number(e.target.value))}
                              placeholder="1440 (24h)"
                              className="ui-input"
                            />
                          </div>
                          <div>
                            <label className="ui-label block mb-1">Description</label>
                            <input
                              type="text"
                              value={act.actionConfig.description || ''}
                              onChange={(e) => updateActionConfig(index, 'description', e.target.value)}
                              placeholder="Follow up with {{lead.name}}"
                              className="ui-input"
                            />
                          </div>
                        </div>
                      )}

                      {act.actionType === 'add_remark' && (
                        <div>
                          <label className="ui-label block mb-1">Remark Notes</label>
                          <textarea
                            value={act.actionConfig.remarks || ''}
                            onChange={(e) => updateActionConfig(index, 'remarks', e.target.value)}
                            placeholder="Add remark notes. Supports variables like {{lead.name}}."
                            className="ui-input h-16"
                          />
                        </div>
                      )}

                      {act.actionType === 'send_notification' && (
                        <div className="space-y-3">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <label className="ui-label block mb-1">Recipient User</label>
                              <select
                                value={act.actionConfig.recipientType === LEAD_ASSIGNEE ? LEAD_ASSIGNEE : act.actionConfig.recipientId || ''}
                                onChange={(e) => updateNotificationRecipient(index, e.target.value)}
                                className="ui-input"
                              >
                                <option value="">Select Recipient</option>
                                <option value={LEAD_ASSIGNEE}>Lead's assigned user</option>
                                {meta?.users.map(u => (
                                  <option key={u.id} value={u.id}>{u.name}</option>
                                ))}
                              </select>
                              {act.actionConfig.recipientType === LEAD_ASSIGNEE && (
                                <p className="text-xs text-ink-faint mt-1">
                                  Skipped if the lead has no active assigned user. If this workflow also assigns the lead, put that step first.
                                </p>
                              )}
                            </div>
                            <div>
                              <label className="ui-label block mb-1">Notification Title</label>
                              <input
                                type="text"
                                value={act.actionConfig.title || ''}
                                onChange={(e) => updateActionConfig(index, 'title', e.target.value)}
                                placeholder="Alert for {{lead.name}}"
                                className="ui-input"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="ui-label block mb-1">Message Body</label>
                            <textarea
                              value={act.actionConfig.message || ''}
                              onChange={(e) => updateActionConfig(index, 'message', e.target.value)}
                              placeholder="Message details..."
                              className="ui-input h-16"
                            />
                          </div>
                        </div>
                      )}

                      {act.actionType === WHATSAPP_STEP && (
                        <WhatsAppTemplateStep
                          config={act.actionConfig}
                          canManage={mayManageWhatsApp}
                          onClosedWon={canRunOnClosedWon(triggerType, triggerConfig.stageId, meta?.stages ?? [])}
                          onChange={(actionConfig) => setActions(actions.map((item, idx) => (idx === index ? { ...item, actionConfig } : item)))}
                        />
                      )}

                      {/* Step delay config */}
                      <div className="pt-2 border-t border-line flex items-center gap-3">
                        <span className="text-xs text-ink-faint font-medium">Execute after delay:</span>
                        <input
                          type="number"
                          value={delay.value || 0}
                          onChange={(e) => updateActionDelay(index, Number(e.target.value), delay.unit)}
                          className="ui-input w-16"
                        />
                        <select
                          value={delay.unit}
                          onChange={(e) => updateActionDelay(index, delay.value, e.target.value)}
                          className="ui-input w-auto"
                        >
                          <option value="seconds">Seconds</option>
                          <option value="minutes">Minutes</option>
                          <option value="hours">Hours</option>
                          <option value="days">Days</option>
                        </select>
                        <div className="flex flex-wrap gap-1 sm:ml-2">
                          <button
                            type="button"
                            onClick={() => updateActionDelay(index, 30, 'minutes')}
                            className="ui-btn ui-btn-secondary"
                          >
                            30m
                          </button>
                          <button
                            type="button"
                            onClick={() => updateActionDelay(index, 1, 'hours')}
                            className="ui-btn ui-btn-secondary"
                          >
                            1h
                          </button>
                          <button
                            type="button"
                            onClick={() => updateActionDelay(index, 2, 'hours')}
                            className="ui-btn ui-btn-secondary"
                          >
                            2h
                          </button>
                          <button
                            type="button"
                            onClick={() => updateActionDelay(index, 24, 'hours')}
                            className="ui-btn ui-btn-secondary"
                          >
                            24h
                          </button>
                        </div>
                      </div>

                      {/* Run Only If re-check conditions panel */}
                      <div className="pt-3 border-t border-line mt-3">
                        <details className="group">
                          <summary className="text-xs font-semibold text-ink-soft hover:text-ink cursor-pointer flex items-center justify-between">
                            <span>Conditional Execution (Run only if...)</span>
                            <span className="text-xs text-emerald-800 group-open:hidden">Configure conditions ▼</span>
                            <span className="text-xs text-emerald-800 hidden group-open:inline">Hide conditions ▲</span>
                          </summary>
                          
                          <div className="pt-3 pl-2 space-y-3">
                            <p className="text-xs text-ink-faint">
                              Evaluate additional criteria on the lead right before executing this step.
                            </p>
                            
                            {(() => {
                              const { groups: runIfGroups, unreadable } = readRunIf(act.runIfConfig);

                              const updateRunIf = (newGroups: ConditionGroup[]) => {
                                updateActionRunIf(index, newGroups.length > 0 ? JSON.stringify(newGroups) : null);
                              };

                              const addGroup = () => {
                                updateRunIf([...runIfGroups, { rules: [{ field: 'name', operator: 'Equals', value: '' }] }]);
                              };

                              const removeGroup = (gIdx: number) => {
                                updateRunIf(runIfGroups.filter((_, idx) => idx !== gIdx));
                              };

                              const addRule = (gIdx: number) => {
                                const updated = [...runIfGroups];
                                updated[gIdx].rules.push({ field: 'name', operator: 'Equals', value: '' });
                                updateRunIf(updated);
                              };

                              const removeRule = (gIdx: number, rIdx: number) => {
                                const updated = [...runIfGroups];
                                updated[gIdx].rules = updated[gIdx].rules.filter((_, idx) => idx !== rIdx);
                                if (updated[gIdx].rules.length === 0) {
                                  updateRunIf(runIfGroups.filter((_, idx) => idx !== gIdx));
                                } else {
                                  updateRunIf(updated);
                                }
                              };

                              const updateRuleLocal = (gIdx: number, rIdx: number, key: keyof ConditionRule, val: any) => {
                                const updated = [...runIfGroups];
                                const rule = updated[gIdx].rules[rIdx];
                                if (key === 'operator') setOperator(rule, val);
                                else rule[key] = val;
                                if (key === 'field') {
                                  const fieldDef = FIELDS.find(f => f.id === val);
                                  const ops = fieldDef ? OPERATORS_BY_TYPE[fieldDef.type] : [];
                                  rule.operator = ops[0] || 'Equals';
                                  rule.value = '';
                                }
                                updateRunIf(updated);
                              };

                              return (
                                <div className="space-y-3">
                                  {unreadable && (
                                    <StepNote>The saved conditions could not be read, so this step is skipped. Add them again, or save to remove them.</StepNote>
                                  )}
                                  {runIfGroups.length === 0 ? (
                                    <div className="text-xs text-ink-faint italic flex justify-between items-center">
                                      <span>Always executes this step after delay.</span>
                                      <button type="button" onClick={addGroup} className="text-emerald-800 font-medium hover:underline">+ Add Condition Group</button>
                                    </div>
                                  ) : (
                                    <div className="space-y-3">
                                      {runIfGroups.map((group, gIdx) => (
                                        <div key={gIdx} className="rounded border border-line bg-canvas p-2 relative space-y-2">
                                          <div className="flex justify-between items-center text-xs font-medium text-ink-faint">
                                            <span>Group {gIdx > 0 ? '(OR)' : ''}</span>
                                            <button type="button" onClick={() => removeGroup(gIdx)} className="text-red-700 hover:text-red-700 lowercase font-medium">remove</button>
                                          </div>

                                          <div className="space-y-2">
                                            {group.rules.map((rule, rIdx) => {
                                              const currentField = FIELDS.find(f => f.id === rule.field);
                                              const operators = currentField ? OPERATORS_BY_TYPE[currentField.type] : [];

                                              return (
                                                <div key={rIdx} className="flex flex-wrap items-center gap-1.5 text-xs">
                                                  {rIdx > 0 && <span className="font-medium text-ink-faint">AND</span>}
                                                  
                                                  <select
                                                    value={rule.field}
                                                    onChange={(e) => updateRuleLocal(gIdx, rIdx, 'field', e.target.value)}
                                                    className="ui-input w-auto"
                                                  >
                                                    {FIELDS.map(f => (
                                                      <option key={f.id} value={f.id}>{STEP_FIELD_LABELS[f.id] || f.label}</option>
                                                    ))}
                                                  </select>

                                                  <select
                                                    value={rule.operator}
                                                    onChange={(e) => updateRuleLocal(gIdx, rIdx, 'operator', e.target.value)}
                                                    className="ui-input w-auto"
                                                  >
                                                    {operators.map(op => (
                                                      <option key={op} value={op}>{op}</option>
                                                    ))}
                                                  </select>

                                                  {!['Is Empty', 'Is Not Empty', 'Is True', 'Is False', 'Is Today', 'Is Yesterday', 'Is Tomorrow'].includes(rule.operator) && (
                                                    <>
                                                      {rule.operator === 'Between' ? (
                                                        <div className="inline-flex gap-1 items-center">
                                                          <input
                                                            type={currentField?.type === 'DATE' ? 'date' : 'number'}
                                                            value={Array.isArray(rule.value) ? rule.value[0] || '' : ''}
                                                            onChange={(e) => {
                                                              const prev = Array.isArray(rule.value) ? rule.value : [];
                                                              updateRuleLocal(gIdx, rIdx, 'value', [e.target.value, prev[1] || '']);
                                                            }}
                                                            placeholder="Min"
                                                            className="ui-input w-16"
                                                          />
                                                          <span className="text-ink-faint font-medium">to</span>
                                                          <input
                                                            type={currentField?.type === 'DATE' ? 'date' : 'number'}
                                                            value={Array.isArray(rule.value) ? rule.value[1] || '' : ''}
                                                            onChange={(e) => {
                                                              const prev = Array.isArray(rule.value) ? rule.value : [];
                                                              updateRuleLocal(gIdx, rIdx, 'value', [prev[0] || '', e.target.value]);
                                                            }}
                                                            placeholder="Max"
                                                            className="ui-input w-16"
                                                          />
                                                        </div>
                                                      ) : ['Is Any Of', 'Is None Of'].includes(rule.operator) && currentField?.type === 'SELECT' ? (
                                                        <select
                                                          multiple
                                                          value={Array.isArray(rule.value) ? rule.value : (rule.value ? [rule.value] : [])}
                                                          onChange={(e) => {
                                                            const opts = Array.from(e.target.selectedOptions, option => option.value);
                                                            updateRuleLocal(gIdx, rIdx, 'value', opts);
                                                          }}
                                                          className="ui-input w-auto"
                                                        >
                                                          {currentField.provider === 'stages' && meta?.stages.map(s => (
                                                            <option key={s.id} value={s.id}>{s.name}</option>
                                                          ))}
                                                          {currentField.provider === 'sources' && meta?.sources.map(s => (
                                                            <option key={s.id} value={s.id}>{s.name}</option>
                                                          ))}
                                                          {currentField.provider === 'users' && meta?.users.map(u => (
                                                            <option key={u.id} value={u.id}>{u.name}</option>
                                                          ))}
                                                        </select>
                                                      ) : currentField?.type === 'SELECT' ? (
                                                        <select
                                                          value={rule.value || ''}
                                                          onChange={(e) => updateRuleLocal(gIdx, rIdx, 'value', e.target.value)}
                                                          className="ui-input w-auto"
                                                        >
                                                          <option value="">Select Option</option>
                                                          {currentField.provider === 'stages' && meta?.stages.map(s => (
                                                            <option key={s.id} value={s.id}>{s.name}</option>
                                                          ))}
                                                          {currentField.provider === 'sources' && meta?.sources.map(s => (
                                                            <option key={s.id} value={s.id}>{s.name}</option>
                                                          ))}
                                                          {currentField.provider === 'users' && meta?.users.map(u => (
                                                            <option key={u.id} value={u.id}>{u.name}</option>
                                                          ))}
                                                        </select>
                                                      ) : DAY_COUNT_OPERATORS.includes(rule.operator) ? (
                                                        <span className="inline-flex items-center gap-1.5">
                                                          <input
                                                            type="number"
                                                            min={1}
                                                            step={1}
                                                            aria-label="Number of days"
                                                            value={isDayCount(rule.value) ? rule.value : ''}
                                                            onChange={(e) => updateRuleLocal(gIdx, rIdx, 'value', e.target.value)}
                                                            placeholder="X"
                                                            className="ui-input w-16"
                                                          />
                                                          <span className="text-xs text-ink-faint">days</span>
                                                        </span>
                                                      ) : currentField?.type === 'DATE' ? (
                                                        <input
                                                          type="date"
                                                          value={rule.value || ''}
                                                          onChange={(e) => updateRuleLocal(gIdx, rIdx, 'value', e.target.value)}
                                                          className="ui-input w-auto"
                                                        />
                                                      ) : currentField?.type === 'NUMBER' ? (
                                                        <input
                                                          type="number"
                                                          value={rule.value ?? ''}
                                                          onChange={(e) => updateRuleLocal(gIdx, rIdx, 'value', e.target.value)}
                                                          placeholder="0"
                                                          className="ui-input w-16"
                                                        />
                                                      ) : (
                                                        <input
                                                          type="text"
                                                          value={rule.value || ''}
                                                          onChange={(e) => updateRuleLocal(gIdx, rIdx, 'value', e.target.value)}
                                                          placeholder="value..."
                                                          className="ui-input w-auto"
                                                        />
                                                      )}
                                                    </>
                                                  )}

                                                  <button type="button" onClick={() => removeRule(gIdx, rIdx)} className="text-red-700 hover:text-red-700 ml-1">×</button>
                                                </div>
                                              );
                                            })}
                                          </div>

                                          <button type="button" onClick={() => addRule(gIdx)} className="text-xs text-emerald-800 font-medium hover:underline">+ Add Condition (AND)</button>
                                        </div>
                                      ))}

                                      <div className="flex gap-2">
                                        <button type="button" onClick={addGroup} className="text-xs text-emerald-800 font-medium hover:underline">+ Add OR Group</button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </details>
                      </div>

                    </div>

                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Action Button Footer */}
        <div className="flex justify-end gap-3 pt-4">
          <button
            onClick={() => navigate('/settings/automations')}
            className="ui-btn ui-btn-secondary"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saveMutation.isPending}
            className={`inline-flex items-center gap-1.5 rounded-control bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-strong transition-colors ${
              saveMutation.isPending ? 'opacity-70 cursor-not-allowed' : ''
            }`}
          >
            <Save className="h-4 w-4" />
            {saveMutation.isPending ? 'Saving...' : 'Save Workflow'}
          </button>
        </div>

      </div>

      {/* Right side: Floating Info & Progress Panel */}
      <div className="w-full lg:w-80 space-y-6">
        
        {/* Progress Checklist */}
        <div className="ui-surface p-5 space-y-4">
          <h3 className="text-sm font-semibold text-ink">Build Checklist</h3>
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-sm text-ink-soft">
              {isNameDone ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-800 fill-emerald-50" />
              ) : (
                <Circle className="h-5 w-5 text-gray-300" />
              )}
              <span className={isNameDone ? 'line-through text-ink-faint' : ''}>Workflow Name defined</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm text-ink-soft">
              {isTriggerDone ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-800 fill-emerald-50" />
              ) : (
                <Circle className="h-5 w-5 text-gray-300" />
              )}
              <span className={isTriggerDone ? 'line-through text-ink-faint' : ''}>Trigger event configured</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm text-ink-soft">
              {isActionsDone ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-800 fill-emerald-50" />
              ) : (
                <Circle className="h-5 w-5 text-gray-300" />
              )}
              <span className={isActionsDone ? 'line-through text-ink-faint' : ''}>At least one action added</span>
            </div>
          </div>

          {!isAllValid && (
            <div className="rounded-control bg-amber-50 p-3 text-xs text-amber-800 flex gap-2">
              <AlertTriangle className="h-4 w-4 flex-shrink-0" />
              <span>Complete all checklist steps to activate and save your automation flow.</span>
            </div>
          )}
        </div>

        {/* Dynamic Variable Reference Card */}
        <div className="ui-surface p-5 space-y-3">
          <h3 className="text-sm font-semibold text-ink flex items-center gap-1.5">
            <Info className="h-4 w-4 text-emerald-800" />
            Template Variables
          </h3>
          <p className="text-xs text-ink-faint">
            Use these variables inside action remarks, comments, and notification fields. They will be auto-replaced at execution time:
          </p>
          <div className="space-y-2 text-xs font-mono bg-canvas p-2.5 rounded-control border border-line text-gray-700">
            <div>{"{{lead.name}}"} - Lead full name</div>
            <div>{"{{lead.email}}"} - Lead email address</div>
            <div>{"{{lead.phone}}"} - Lead phone number</div>
            <div>{"{{lead.expectedRevenue}}"} - Estimated revenue</div>
          </div>
        </div>

      </div>

    </div>
      </div>
    </DashboardLayout>
  );
};

export default CreateWorkflowPage;
