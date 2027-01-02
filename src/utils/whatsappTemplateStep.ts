import type { WhatsAppMessageTemplate } from '../services/whatsappAutomation.api';
import { formatCurrency } from './currency';

/** The workflow step "Send WhatsApp template". The server has the same list of sources. */
export const WHATSAPP_STEP = 'send_whatsapp_template';

export interface TemplateVariable { source: string; text?: string; fallback?: string }
export interface WhatsAppStepConfig { templateName?: string; language?: string; variables?: Record<string, TemplateVariable> }

export const VARIABLE_SOURCES: Array<{ id: string; label: string; sample: () => string }> = [
  { id: 'name', label: 'Lead name', sample: () => 'Anjali Nair' },
  { id: 'phone', label: 'Lead phone', sample: () => '+91 90000 00001' },
  { id: 'email', label: 'Lead email', sample: () => 'anjali@example.com' },
  { id: 'companyName', label: 'Lead company', sample: () => 'Nair Interiors' },
  { id: 'totalAmount', label: 'Total amount', sample: () => formatCurrency(150000, { minimumFractionDigits: 0 }) },
  { id: 'balance', label: 'Balance to pay', sample: () => formatCurrency(100000, { minimumFractionDigits: 0 }) },
  { id: 'expectedRevenue', label: 'Expected revenue', sample: () => formatCurrency(200000, { minimumFractionDigits: 0 }) },
  { id: 'stage', label: 'Stage', sample: () => 'Closed' },
  { id: 'source', label: 'Lead source', sample: () => 'Facebook' },
  { id: 'assignee', label: 'Assigned user', sample: () => 'Rahul' },
  { id: 'nextFollowUp', label: 'Next follow-up', sample: () => '5 Jan 2027, 11:00 AM' },
  { id: 'myCompany', label: 'Your company name', sample: () => 'Your company' },
  { id: 'text', label: 'Fixed text', sample: () => '' },
];

const PLACEHOLDER = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;

/** The message as a made-up customer would read it. A field without a choice stays visible as {{1}}. */
export const previewBody = (template: WhatsAppMessageTemplate, variables: WhatsAppStepConfig['variables'] = {}): string =>
  (template.body ?? '').replace(PLACEHOLDER, (placeholder, name) => {
    const choice = variables[name];
    const value = choice?.source === 'text' ? choice.text?.trim() : VARIABLE_SOURCES.find(({ id }) => id === choice?.source)?.sample();
    return value || choice?.fallback?.trim() || placeholder;
  });

/** What is missing in the step, or null. `template` is undefined while the list is not loaded. */
export const getWhatsAppStepError = (config: WhatsAppStepConfig, template?: WhatsAppMessageTemplate): string | null => {
  if (!config.templateName) return 'Choose a WhatsApp template.';
  const missing = template?.variables.find((name) => {
    const choice = config.variables?.[name];
    return !choice?.source || (choice.source === 'text' && !choice.text?.trim() && !choice.fallback?.trim());
  });
  return missing ? `Choose what goes into {{${missing}}} of the WhatsApp template.` : null;
};

/** Can this trigger fire for a lead in a won stage? Changing a lead and entering such a stage also start the automatic Thank You. */
export const canRunOnClosedWon = (triggerType: string, stageId: string | undefined, stages: { id: string; isClosed?: boolean; isLOB?: boolean }[]): boolean => {
  const won = stages.filter((stage) => stage.isClosed && !stage.isLOB);
  if (triggerType === 'lead.updated') return won.length > 0;
  return triggerType === 'lead.stage_changed' && won.some((stage) => !stageId || stage.id === stageId);
};
