import React, { useId } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getWhatsAppAutomation, getWhatsAppErrorText, WHATSAPP_AUTOMATION_KEY } from '../../services/whatsappChat.api';
import {
  getMessageTemplates,
  getWorkflowMessageSettings,
  WHATSAPP_MESSAGE_TEMPLATES_KEY,
  WORKFLOW_MESSAGES_KEY,
  type WhatsAppMessageTemplate,
} from '../../services/whatsappAutomation.api';
import { previewBody, VARIABLE_SOURCES, type TemplateVariable, type WhatsAppStepConfig } from '../../utils/whatsappTemplateStep';
import TemplatePreview from './TemplatePreview';

const keyOf = ({ name, language }: { name: string; language: string }) => `${name}|${language}`;
const category = (value: string) => value.charAt(0) + value.slice(1).toLowerCase();
const Note: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="rounded-control bg-amber-50 p-2 text-xs text-amber-800">{children}</p>
);

/** Settings of the workflow step "Send WhatsApp template": the template, what goes into its fields, and a preview */
const WhatsAppTemplateStep: React.FC<{
  config: WhatsAppStepConfig;
  onChange: (config: WhatsAppStepConfig) => void;
  canManage: boolean;
  /** The workflow can start when a lead is won */
  onClosedWon: boolean;
}> = ({ config, onChange, canManage, onClosedWon }) => {
  const id = useId();
  const templates = useQuery({ queryKey: WHATSAPP_MESSAGE_TEMPLATES_KEY, queryFn: getMessageTemplates, enabled: canManage });
  const settings = useQuery({ queryKey: WORKFLOW_MESSAGES_KEY, queryFn: getWorkflowMessageSettings, enabled: canManage });
  const automatic = useQuery({ queryKey: WHATSAPP_AUTOMATION_KEY, queryFn: getWhatsAppAutomation, enabled: canManage && onClosedWon });

  if (!canManage) {
    return (
      <div data-testid="whatsapp-step-locked">
        <Note>
          {config.templateName ? `Sends the WhatsApp template "${config.templateName}". ` : ''}
          Changing or switching on a workflow that sends WhatsApp messages needs the "System Config" permission.
        </Note>
      </div>
    );
  }

  const items = templates.data?.items ?? [];
  const chosen = config.templateName ? `${config.templateName}|${config.language}` : '';
  const template = items.find((item) => keyOf(item) === chosen);
  const settingsLink = <Link to="/settings/whatsapp" className="font-medium underline">WhatsApp settings</Link>;

  const choose = (key: string) => {
    const next = items.find((item) => keyOf(item) === key);
    if (!next) return onChange({});
    // Fields with the same name keep their choice
    const kept = next.variables.filter((name) => config.variables?.[name]).map((name) => [name, config.variables![name]] as const);
    onChange({ templateName: next.name, language: next.language, variables: Object.fromEntries(kept) });
  };
  const setVariable = (name: string, changes: Partial<TemplateVariable>) =>
    onChange({ ...config, variables: { ...config.variables, [name]: { ...(config.variables?.[name] ?? { source: '' }), ...changes } } });
  const label = (item: WhatsAppMessageTemplate) =>
    `${item.name} (${item.language}) · ${category(item.category)}${item.reason ? ` · ${item.reason}` : ''}`;

  return (
    <div className="space-y-3" data-testid="whatsapp-step">
      {settings.data?.switchedOffOnServer && <Note>WhatsApp automations are switched off on the server. Nothing is sent until that changes.</Note>}
      {settings.data && !settings.data.consent && (
        <Note>Before this workflow can be switched on, confirm in the {settingsLink} that your customers agreed to receive messages.</Note>
      )}
      {settings.data && !settings.data.enabled && <Note>"WhatsApp automations" is switched off, so this step sends nothing yet. Switch it on in the {settingsLink}.</Note>}
      {onClosedWon && automatic.data?.thankYouOnLeadClosed && <Note>The automatic Thank You message is also on — the customer may get two messages.</Note>}
      {templates.error && <p role="alert" className="text-xs text-red-700">{getWhatsAppErrorText(templates.error)}</p>}
      {templates.data && !templates.data.connected && <Note>No WhatsApp number is connected. Connect one in the {settingsLink}.</Note>}
      <div>
        <label htmlFor={`${id}-template`} className="ui-label block mb-1">WhatsApp template</label>
        <select id={`${id}-template`} className="ui-input" data-testid="whatsapp-step-template" value={chosen} onChange={(event) => choose(event.target.value)}>
          <option value="">{templates.isPending ? 'Loading templates...' : 'Select a template'}</option>
          {chosen && !template && <option value={chosen}>{config.templateName} ({config.language}){templates.data ? ' · Not found in Meta' : ''}</option>}
          {items.map((item) => (
            <option key={keyOf(item)} value={keyOf(item)} disabled={!item.selectable}>{label(item)}</option>
          ))}
        </select>
        <p className="mt-1 text-xs text-ink-faint">
          Only templates approved by Meta can be chosen. A new one is missing? Use "Refresh templates" in the {settingsLink}.
        </p>
      </div>
      {template && !template.selectable && <Note>This template cannot be used right now. {template.reason}</Note>}
      {template && template.variables.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="ui-label mb-1">What goes into the message</legend>
          {template.variables.map((name) => {
            const choice = config.variables?.[name];
            return (
              <div key={name} className="grid gap-2 rounded-control border border-line p-3 sm:grid-cols-[5rem_1fr_1fr]" data-testid={`whatsapp-variable-${name}`}>
                <span className="self-center font-mono text-xs text-ink-soft">{`{{${name}}}`}</span>
                <div className="space-y-2">
                  <select className="ui-input" aria-label={`Value for {{${name}}}`} value={choice?.source ?? ''} onChange={(event) => setVariable(name, { source: event.target.value })}>
                    <option value="">Select a value</option>
                    {VARIABLE_SOURCES.map((source) => <option key={source.id} value={source.id}>{source.label}</option>)}
                  </select>
                  {choice?.source === 'text' && (
                    <input className="ui-input" aria-label={`Text for {{${name}}}`} placeholder="Text" maxLength={500} value={choice.text ?? ''} onChange={(event) => setVariable(name, { text: event.target.value })} />
                  )}
                </div>
                {choice?.source !== 'text' && (
                  <input
                    className="ui-input"
                    aria-label={`If empty, use for {{${name}}}`}
                    placeholder="If empty, use... (optional)"
                    maxLength={500}
                    value={choice?.fallback ?? ''}
                    onChange={(event) => setVariable(name, { fallback: event.target.value })}
                  />
                )}
              </div>
            );
          })}
          <p className="text-xs text-ink-faint">If a field of the lead is empty and there is no fallback, the message is not sent.</p>
        </fieldset>
      )}
      {template && (
        <div>
          <p className="ui-label mb-1">Preview with sample data</p>
          <TemplatePreview template={template} body={previewBody(template, config.variables)} />
        </div>
      )}
      <p className="text-xs text-ink-faint">
        Goes out from 9:00 to 20:00; later messages wait until 9:00 and are checked again. One customer gets the same template at most
        once in 24 hours. Bulk edits never send messages. Meta may charge for each message.
      </p>
    </div>
  );
};

export default WhatsAppTemplateStep;
