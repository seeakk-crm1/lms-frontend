import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { getWhatsAppErrorText } from '../../services/whatsappChat.api';
import {
  getMessageTemplates,
  getWorkflowMessageSettings,
  refreshMessageTemplates,
  updateWorkflowMessageSettings,
  WHATSAPP_MESSAGE_TEMPLATES_KEY,
  WORKFLOW_MESSAGES_KEY,
} from '../../services/whatsappAutomation.api';
import { Alert, Switch } from './SettingsControls';

const words = (text: string) => text.split(/[,\n]/).map((word) => word.trim()).filter(Boolean);
const when = (value: string) => format(new Date(value), 'd MMM yyyy, p');

/** "WhatsApp automations": the switch, the customers' consent, the daily limit, opt-out words and the template list */
const WorkflowMessagesSection: React.FC = () => {
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: WORKFLOW_MESSAGES_KEY, queryFn: getWorkflowMessageSettings });
  const templates = useQuery({ queryKey: WHATSAPP_MESSAGE_TEMPLATES_KEY, queryFn: getMessageTemplates });
  const [draft, setDraft] = useState<{ cap: string; keywords: string } | null>(null);
  const onError = (error: unknown) => toast.error(getWhatsAppErrorText(error));
  const save = useMutation({
    mutationFn: updateWorkflowMessageSettings,
    onSuccess: (view, changes) => {
      queryClient.setQueryData(WORKFLOW_MESSAGES_KEY, view);
      if (changes.dailyCap !== undefined) setDraft(null);
      toast.success('Saved.');
    },
    onError,
  });
  const refresh = useMutation({
    mutationFn: refreshMessageTemplates,
    onSuccess: (view) => {
      queryClient.setQueryData(WHATSAPP_MESSAGE_TEMPLATES_KEY, view);
      toast.success('Templates refreshed.');
    },
    onError,
  });
  const { data } = settings;
  const form = draft ?? { cap: String(data?.dailyCap ?? ''), keywords: data?.optOutKeywords.join(', ') ?? '' };
  const cap = Number(form.cap);
  const isCapValid = /^\d+$/.test(form.cap.trim()) && cap >= 1 && cap <= 10_000;

  return (
    <section className="ui-surface ui-solid space-y-5 p-5" aria-labelledby="workflow-messages-title" data-testid="workflow-messages">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2 id="workflow-messages-title" className="ui-section-title">WhatsApp automations</h2>
          <p id="workflow-messages-hint" className="ui-hint">
            Lets your workflows send WhatsApp templates that Meta has approved, for example when a lead reaches a stage. Messages go out
            from 9:00 to 20:00. Off unless you switch it on.
          </p>
        </div>
        {data && (
          <Switch checked={data.enabled} disabled={save.isPending} labelledBy="workflow-messages-title" describedBy="workflow-messages-hint" testId="workflow-messages-switch" onClick={() => save.mutate({ enabled: !data.enabled })} />
        )}
      </div>
      {settings.isPending && <p className="ui-hint">Loading...</p>}
      {settings.error && <Alert tone="error">{getWhatsAppErrorText(settings.error)}</Alert>}
      {data && (
        <>
          {data.switchedOffOnServer && <Alert tone="warning">SEEAKK has switched off WhatsApp automations on the server for now. Nothing is sent.</Alert>}
          <div className="border-t border-line pt-4">
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-emerald-700"
                data-testid="workflow-messages-consent"
                checked={Boolean(data.consent)}
                disabled={save.isPending}
                onChange={(event) => save.mutate({ consent: event.target.checked })}
              />
              <span>
                <span className="font-medium text-ink">Our customers agreed to receive WhatsApp messages from us</span>
                <span className="ui-hint block">
                  {data.consent
                    ? `Confirmed by ${data.consent.by} on ${when(data.consent.at)}.`
                    : 'WhatsApp requires this. Without it, a workflow that sends WhatsApp messages cannot be switched on.'}
                </span>
              </span>
            </label>
          </div>
          <form
            className="space-y-3 border-t border-line pt-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (isCapValid) save.mutate({ dailyCap: cap, optOutKeywords: words(form.keywords) });
            }}
          >
            <div>
              <label htmlFor="workflow-messages-cap" className="ui-label mb-1 block">Most automatic templates per day</label>
              <input
                id="workflow-messages-cap"
                inputMode="numeric"
                className="ui-input w-32"
                value={form.cap}
                aria-invalid={!isCapValid}
                onChange={(event) => setDraft({ ...form, cap: event.target.value })}
              />
              <p className={`mt-1 text-xs ${isCapValid ? 'text-ink-faint' : 'text-red-700'}`}>
                {isCapValid ? `${data.sentToday} today so far. Messages above the limit are not sent.` : 'Enter a whole number from 1 to 10,000.'}
              </p>
            </div>
            <div>
              <label htmlFor="workflow-messages-words" className="ui-label mb-1 block">More words that stop automatic messages</label>
              <input
                id="workflow-messages-words"
                className="ui-input"
                placeholder="No more, വേണ്ട"
                value={form.keywords}
                onChange={(event) => setDraft({ ...form, keywords: event.target.value })}
              />
              <p className="ui-hint mt-1">
                {data.builtInKeywords.join(' and ')} always work. Separate words with commas. The customer's whole message must be the word.
                They then get no automatic messages (workflows, Welcome, Thank You, introduction); your team can still reply.
              </p>
            </div>
            <button type="submit" className="ui-btn ui-btn-secondary" data-testid="workflow-messages-save" disabled={!draft || !isCapValid || save.isPending}>Save</button>
          </form>
        </>
      )}
      <div className="space-y-3 border-t border-line pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-medium text-ink">Templates from Meta</h3>
            <p className="ui-hint">{templates.data?.syncedAt ? `Last refreshed ${when(templates.data.syncedAt)}. ` : ''}Refreshed by itself every 6 hours.</p>
          </div>
          <button type="button" className="ui-btn ui-btn-secondary" data-testid="workflow-messages-refresh" disabled={refresh.isPending || !templates.data?.connected} onClick={() => refresh.mutate()}>
            <RefreshCw size={16} aria-hidden="true" className={refresh.isPending ? 'animate-spin' : ''} />
            {refresh.isPending ? 'Asking Meta...' : 'Refresh templates'}
          </button>
        </div>
        {templates.error && <Alert tone="error">{getWhatsAppErrorText(templates.error)}</Alert>}
        {templates.data && !templates.data.connected && <p className="ui-hint">Connect a WhatsApp number first.</p>}
        {templates.data?.connected && !templates.data.items.length && <p className="ui-hint">No templates yet. Create them in Meta's WhatsApp Manager, then refresh.</p>}
        {Boolean(templates.data?.items.length) && (
          <ul className="divide-y divide-line" data-testid="workflow-messages-templates">
            {templates.data!.items.map((item) => (
              <li key={`${item.name}|${item.language}`} className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm ${item.selectable ? 'text-ink' : 'text-ink-faint'}`}>
                <span className="min-w-0 break-words">
                  <span className="font-medium">{item.name}</span> <span className="text-xs">({item.language})</span>
                  {item.reason && <span className="block text-xs">{item.reason}</span>}
                </span>
                <span className="text-xs">{item.category.toLowerCase()} · <span className={item.status === 'APPROVED' ? 'text-emerald-800' : ''}>{item.status.toLowerCase().replace(/_/g, ' ')}</span></span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

export default WorkflowMessagesSection;
