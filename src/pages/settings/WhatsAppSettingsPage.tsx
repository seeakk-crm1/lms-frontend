import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy } from 'lucide-react';
import toast from 'react-hot-toast';
import DialogFrame from '../../components/common/DialogFrame';
import WhatsAppIcon from '../../components/common/WhatsAppIcon';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import useAuthStore from '../../store/useAuthStore';
import { hasPermission } from '../../utils/permissions';
import {
  completeWhatsAppEmbeddedSignup,
  getWhatsAppAssignmentSettings,
  updateWhatsAppAssignmentSettings,
  WHATSAPP_ASSIGNMENT_KEY,
  connectWhatsApp,
  disconnectWhatsApp,
  getWhatsAppAutomation,
  getWhatsAppConnection,
  getWhatsAppErrorText,
  retryWhatsAppAppSync,
  updateWhatsAppAutomation,
  WHATSAPP_AUTOMATION_KEY,
  WHATSAPP_CONNECTION_KEY,
  WHATSAPP_RETENTION_DAYS,
} from '../../services/whatsappChat.api';
import { getSignupProblem, readSignupEvent, type SignupResult } from '../../utils/whatsappSignup';
import type { WhatsAppAssignmentSettings, WhatsAppAutomationSettings, WhatsAppConnectionView } from '../../services/whatsappChat.api';

const Alert: React.FC<{ tone: 'warning' | 'error'; children: React.ReactNode }> = ({ tone, children }) => (
  <p
    role="alert"
    className={`rounded-control border px-4 py-3 text-sm ${
      tone === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-900'
    }`}
  >
    {children}
  </p>
);

const FIELDS = [
  { name: 'businessAccountId', label: 'WhatsApp Business Account ID', type: 'text' },
  { name: 'phoneNumberId', label: 'Phone number ID', type: 'text' },
  { name: 'accessToken', label: 'Access token', type: 'password' },
] as const;

const ConnectForm: React.FC<{ onSaved: (view: WhatsAppConnectionView) => void; onCancel?: () => void }> = ({ onSaved, onCancel }) => {
  const [values, setValues] = useState({ businessAccountId: '', phoneNumberId: '', accessToken: '' });
  const connect = useMutation({
    gcTime: 0, // The token is not kept in memory after the request
    mutationFn: () => connectWhatsApp(values),
    onSuccess: (view) => {
      onSaved(view);
      toast.success('WhatsApp number connected.');
    },
  });

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        connect.mutate();
      }}
    >
      {FIELDS.map(({ name, label, type }) => (
        <div key={name}>
          <label htmlFor={`whatsapp-${name}`} className="ui-label mb-1 block">
            {label}
          </label>
          <input
            id={`whatsapp-${name}`}
            type={type}
            required
            autoComplete={type === 'password' ? 'new-password' : 'off'}
            inputMode={type === 'text' ? 'numeric' : undefined}
            value={values[name]}
            onChange={(event) => setValues({ ...values, [name]: event.target.value })}
            className="ui-input"
          />
        </div>
      ))}
      <p className="ui-hint">
        Both IDs are in the Meta app under WhatsApp, API Setup. Use a permanent system user token: the temporary one there stops
        working after a day. SEEAKK stores the token encrypted and never shows it again.
      </p>
      {connect.error && <Alert tone="error">{getWhatsAppErrorText(connect.error)}</Alert>}
      <div className="flex gap-2">
        <button type="submit" className="ui-btn ui-btn-primary" disabled={connect.isPending}>
          {connect.isPending ? 'Checking with Meta...' : 'Connect'}
        </button>
        {onCancel && (
          <button type="button" className="ui-btn ui-btn-secondary" onClick={onCancel} disabled={connect.isPending}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
};

type SignupConfig = NonNullable<WhatsAppConnectionView['embeddedSignup']>;
declare global {
  interface Window {
    FB?: any;
    fbAsyncInit?: () => void;
  }
}

/** Loads Meta's JavaScript SDK once, only when the company starts the signup */
const loadMetaSdk = (config: SignupConfig): Promise<any> =>
  new Promise((resolve, reject) => {
    const init = () => {
      window.FB.init({ appId: config.appId, autoLogAppEvents: false, xfbml: false, version: config.graphApiVersion });
      resolve(window.FB);
    };
    if (window.FB) return init();
    window.fbAsyncInit = init;
    const script = document.createElement('script');
    script.src = 'https://connect.facebook.net/en_US/sdk.js';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onerror = () => reject(new Error('Meta could not be reached.'));
    document.body.appendChild(script);
  });

const randomDigits = (length: number) => Array.from(crypto.getRandomValues(new Uint8Array(length)), (value) => value % 10).join('').replace(/^0/, '1');

/**
 * Meta's Embedded Signup: the company signs in with Meta and chooses or creates its own WhatsApp Business account
 * and number. SEEAKK receives a one-time code and the IDs; the server exchanges the code for the company's token.
 * In local test mode (mock) nothing is sent to Meta.
 */
const EmbeddedSignup: React.FC<{ config: SignupConfig; onSaved: (view: WhatsAppConnectionView) => void }> = ({ config, onSaved }) => {
  const [coexistence, setCoexistence] = useState(false);
  const [pin, setPin] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const session = useRef<SignupResult | null>(null);
  const complete = useMutation({
    gcTime: 0,
    mutationFn: completeWhatsAppEmbeddedSignup,
    onSuccess: (view) => {
      onSaved(view);
      toast.success('WhatsApp number connected.');
    },
  });

  // Meta reports the chosen account and number to this page while its window is open
  useEffect(() => {
    if (config.mock) return undefined;
    const listen = (event: MessageEvent) => {
      const signup = readSignupEvent(event.origin, event.data);
      if (signup?.kind === 'finished') session.current = signup.result;
      if (signup?.kind === 'cancelled') setProblem('The signup was closed before it finished. Start it again when you are ready.');
      if (signup?.kind === 'failed') setProblem('Meta reported a problem during the signup. Start it again.');
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [config.mock]);

  const start = async () => {
    setProblem(null);
    if (!coexistence && !config.mock && !/^\d{6}$/.test(pin)) {
      setProblem('Choose a 6-digit PIN for the new number first.');
      return;
    }
    if (config.mock) {
      complete.mutate({ code: 'mock-code', businessAccountId: randomDigits(15), phoneNumberId: randomDigits(15), coexistence });
      return;
    }
    try {
      const FB = await loadMetaSdk(config);
      session.current = null;
      FB.login(
        (response: any) => {
          const code = response?.authResponse?.code;
          if (!code) return setProblem('The signup was not completed.');
          const result = session.current;
          const signupProblem = getSignupProblem(result, coexistence);
          if (signupProblem || !result?.businessAccountId) return setProblem(signupProblem);
          const { businessAccountId, phoneNumberId } = result;
          complete.mutate({
            code,
            businessAccountId,
            ...(phoneNumberId && { phoneNumberId }),
            coexistence: result.coexistence,
            ...(!result.coexistence && { pin }),
          });
        },
        {
          config_id: config.configurationId,
          response_type: 'code',
          override_default_response_type: true,
          extras: { setup: {}, sessionInfoVersion: '3', ...(coexistence && { featureType: 'whatsapp_business_app_onboarding' }) },
        },
      );
    } catch {
      setProblem('Meta could not be reached. Check the internet connection and try again.');
    }
  };

  return (
    <div className="space-y-4" data-testid="whatsapp-embedded-signup">
      <fieldset className="space-y-2">
        <legend className="ui-label mb-1">How will you use the number?</legend>
        <label className="flex items-start gap-2 text-sm">
          <input type="radio" name="whatsapp-mode" checked={!coexistence} onChange={() => setCoexistence(false)} className="mt-1" />
          <span>
            <span className="font-medium text-ink">Only in SEEAKK</span>
            <span className="block text-ink-soft">A new number, or one that is not used in the WhatsApp Business app.</span>
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="radio"
            name="whatsapp-mode"
            checked={coexistence}
            onChange={() => setCoexistence(true)}
            className="mt-1"
            data-testid="whatsapp-coexistence"
          />
          <span>
            <span className="font-medium text-ink">In SEEAKK and in the WhatsApp Business app on the phone</span>
            <span className="block text-ink-soft">Coexistence. Meta decides which numbers can do this; it shows the option in its window when yours can.</span>
          </span>
        </label>
      </fieldset>
      {!coexistence && !config.mock && (
        <div>
          <label htmlFor="whatsapp-pin" className="ui-label mb-1 block">Two-step verification PIN for the number</label>
          <input
            id="whatsapp-pin"
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={6}
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, ''))}
            className="ui-input w-40"
          />
          <p className="ui-hint mt-1">Six digits. Keep it safe: Meta asks for it when the number is registered again.</p>
        </div>
      )}
      {config.mock && <p className="ui-hint">Test mode: a test number is connected and nothing is sent to Meta.</p>}
      {(problem || complete.error) && <Alert tone="error">{problem ?? getWhatsAppErrorText(complete.error)}</Alert>}
      <button type="button" className="ui-btn ui-btn-primary" onClick={() => void start()} disabled={complete.isPending} data-testid="whatsapp-embedded-signup-start">
        {complete.isPending ? 'Connecting...' : config.mock ? 'Connect a test number' : 'Continue with Meta'}
      </button>
    </div>
  );
};

const DisconnectDialog: React.FC<{ onDone: (view: WhatsAppConnectionView) => void; onClose: () => void }> = ({ onDone, onClose }) => {
  const disconnect = useMutation({ mutationFn: disconnectWhatsApp, onSuccess: onDone });
  return (
    <DialogFrame labelledBy="whatsapp-disconnect-title" className="max-w-md" onDismiss={disconnect.isPending ? undefined : onClose}>
      <div className="space-y-3 p-6">
        <h2 id="whatsapp-disconnect-title" className="ui-section-title">
          Disconnect this number?
        </h2>
        <p className="text-sm text-ink-soft">
          New WhatsApp messages will no longer reach SEEAKK. The chats you already have are kept.
        </p>
        {disconnect.error && <Alert tone="error">{getWhatsAppErrorText(disconnect.error)}</Alert>}
      </div>
      <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
        <button type="button" className="ui-btn ui-btn-secondary" onClick={onClose} disabled={disconnect.isPending}>
          Cancel
        </button>
        <button type="button" className="ui-btn ui-btn-danger" onClick={() => disconnect.mutate()} disabled={disconnect.isPending}>
          Disconnect
        </button>
      </div>
    </DialogFrame>
  );
};

type Switchable = 'welcomeOnFirstMessage' | 'welcomeOnLeadCreated' | 'thankYouOnLeadClosed';
const AUTOMATIONS: Array<{ key: Switchable; title: string; hint: string }> = [
  {
    key: 'welcomeOnFirstMessage',
    title: 'Welcome a customer who writes for the first time',
    hint: 'When someone sends your WhatsApp number their first message, they automatically get your active Welcome template as a reply. Off unless you switch it on.',
  },
  {
    key: 'welcomeOnLeadCreated',
    title: 'Welcome a new lead',
    hint: 'When a lead is created whose number has written to you in the last 24 hours, sends the active Welcome template. A chat gets one welcome, whichever comes first.',
  },
  {
    key: 'thankYouOnLeadClosed',
    title: 'Thank a lead when it is closed won',
    hint: 'Sends the chosen Thank You template once per lead, if the customer wrote in the last 24 hours.',
  },
];

const Switch: React.FC<{ checked: boolean; disabled?: boolean; onClick: () => void; labelledBy: string; describedBy: string; testId: string }> = ({ checked, disabled, onClick, labelledBy, describedBy, testId }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-labelledby={labelledBy}
    aria-describedby={describedBy}
    data-testid={testId}
    disabled={disabled}
    onClick={onClick}
    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'bg-brand' : 'bg-gray-400'}`}
  >
    <span aria-hidden="true" className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
  </button>
);

/** Automatic messages: each switch is saved as soon as it changes. */
const ASSIGNMENT_SWITCH_ID = 'assignment-intro';

/** Team inbox: automatic assignment of new chats and the introduction of the salesperson to the customer */
const AssignmentSection: React.FC = () => {
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: WHATSAPP_ASSIGNMENT_KEY, queryFn: getWhatsAppAssignmentSettings });
  const [draft, setDraft] = useState<{ introTemplate: string; introMetaTemplateName: string; introMetaTemplateLanguage: string } | null>(null);
  const save = useMutation({
    mutationFn: updateWhatsAppAssignmentSettings,
    onSuccess: (view) => {
      queryClient.setQueryData(WHATSAPP_ASSIGNMENT_KEY, view);
      setDraft(null);
      toast.success('Saved.');
    },
    onError: (error) => toast.error(getWhatsAppErrorText(error)),
  });
  const data: WhatsAppAssignmentSettings | undefined = settings.data;
  const texts = draft ?? {
    introTemplate: data?.introTemplate ?? '',
    introMetaTemplateName: data?.introMetaTemplateName ?? '',
    introMetaTemplateLanguage: data?.introMetaTemplateLanguage ?? '',
  };
  const edit = (changes: Partial<typeof texts>) => setDraft({ ...texts, ...changes });
  const pool = new Set(data?.autoAssignUserIds ?? []);
  const togglePool = (id: string) => {
    const next = new Set(pool);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    save.mutate({ autoAssignUserIds: [...next] });
  };

  return (
    <section className="ui-surface ui-solid space-y-5 p-5" aria-labelledby="whatsapp-assignment-title" data-testid="whatsapp-assignment-settings">
      <div>
        <h2 id="whatsapp-assignment-title" className="ui-section-title">Team inbox</h2>
        <p className="ui-hint mt-1">
          Every chat arrives at your company's number. Managers see all chats; each salesperson sees the chats assigned to them and
          the chats of their own leads. Replies always go out from your company's number.
        </p>
      </div>
      {settings.isPending && <p className="ui-hint">Loading...</p>}
      {settings.error && <Alert tone="error">{getWhatsAppErrorText(settings.error)}</Alert>}
      {data && (
        <>
          <div>
            <label htmlFor="assignment-mode" className="ui-label mb-1 block">Assign new chats</label>
            <select
              id="assignment-mode"
              className="ui-input"
              data-testid="assignment-mode"
              value={data.autoAssignMode}
              disabled={save.isPending}
              onChange={(event) => save.mutate({ autoAssignMode: event.target.value as WhatsAppAssignmentSettings['autoAssignMode'] })}
            >
              <option value="OFF">Manually (managers assign each chat)</option>
              <option value="ROUND_ROBIN">Automatically, in turn</option>
            </select>
            <p className="ui-hint mt-1">
              Automatically: a new chat goes to the owner of its lead, otherwise to the next salesperson below. Inactive users are skipped.
            </p>
          </div>
          {data.autoAssignMode === 'ROUND_ROBIN' && (
            <fieldset>
              <legend className="ui-label mb-1">Salespeople who take turns</legend>
              {data.users.length === 0 && <p className="ui-hint">No active user can use WhatsApp chats yet.</p>}
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {data.users.map((user) => (
                  <li key={user.id}>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={pool.has(user.id)}
                        disabled={save.isPending}
                        onChange={() => togglePool(user.id)}
                        data-testid="assignment-pool-user"
                      />
                      <span className="text-ink">{user.name}</span>
                      {!user.hasStaffPhone && <span className="text-xs text-amber-800">no phone number</span>}
                    </label>
                  </li>
                ))}
              </ul>
              {pool.size === 0 && <p className="ui-hint mt-1 text-amber-800">Choose at least one salesperson, or new chats stay unassigned.</p>}
            </fieldset>
          )}

          <div className="space-y-3 border-t border-line pt-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p id={ASSIGNMENT_SWITCH_ID} className="text-sm font-medium text-ink">Introduce the salesperson to the customer</p>
                <p id={`${ASSIGNMENT_SWITCH_ID}-hint`} className="ui-hint">
                  When a chat is assigned, the customer automatically gets a message with the salesperson's name and phone number from
                  their SEEAKK profile. Switch it on only if your salespeople agree to share their number. Off unless you switch it
                  on. Not sent when the profile has no phone number.
                </p>
              </div>
              <Switch
                checked={data.introOnAssign}
                disabled={save.isPending}
                onClick={() => save.mutate({ introOnAssign: !data.introOnAssign })}
                labelledBy={ASSIGNMENT_SWITCH_ID}
                describedBy={`${ASSIGNMENT_SWITCH_ID}-hint`}
                testId="assignment-intro-switch"
              />
            </div>
            {data.introOnAssign && (
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  save.mutate({
                    introTemplate: texts.introTemplate.trim() || null,
                    introMetaTemplateName: texts.introMetaTemplateName.trim() || null,
                    introMetaTemplateLanguage: texts.introMetaTemplateLanguage.trim() || null,
                  });
                }}
              >
                <div>
                  <label htmlFor="assignment-intro-text" className="ui-label mb-1 block">Introduction text</label>
                  <textarea
                    id="assignment-intro-text"
                    className="ui-input min-h-24"
                    maxLength={1024}
                    placeholder={data.defaultIntroTemplate}
                    value={texts.introTemplate}
                    onChange={(event) => edit({ introTemplate: event.target.value })}
                    data-testid="assignment-intro-text"
                  />
                  <p className="ui-hint mt-1">
                    Empty uses the text shown. Fill-ins: {'{{salesperson_name}}'}, {'{{salesperson_phone}}'}, {'{{company_name}}'}, {'{{lead_name}}'}.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
                  <div>
                    <label htmlFor="assignment-meta-template" className="ui-label mb-1 block">Approved Meta template (optional)</label>
                    <input
                      id="assignment-meta-template"
                      className="ui-input"
                      placeholder="salesperson_intro"
                      value={texts.introMetaTemplateName}
                      onChange={(event) => edit({ introMetaTemplateName: event.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="assignment-meta-language" className="ui-label mb-1 block">Language</label>
                    <input
                      id="assignment-meta-language"
                      className="ui-input"
                      placeholder="en"
                      value={texts.introMetaTemplateLanguage}
                      onChange={(event) => edit({ introMetaTemplateLanguage: event.target.value })}
                    />
                  </div>
                </div>
                <p className="ui-hint">
                  WhatsApp allows free text only within 24 hours of the customer's last message. Later, the introduction is sent as this
                  template, if you set one; its body takes the salesperson's name, phone number and company name, in that order.
                </p>
                <button type="submit" className="ui-btn ui-btn-secondary" disabled={save.isPending || !draft} data-testid="assignment-intro-save">
                  Save introduction
                </button>
              </form>
            )}
          </div>
        </>
      )}
    </section>
  );
};

const AutomationSection: React.FC = () => {
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: WHATSAPP_AUTOMATION_KEY, queryFn: getWhatsAppAutomation });
  const save = useMutation({
    mutationFn: updateWhatsAppAutomation,
    onSuccess: (view) => {
      queryClient.setQueryData(WHATSAPP_AUTOMATION_KEY, view);
      toast.success('Saved.');
    },
    onError: (error) => toast.error(getWhatsAppErrorText(error)),
  });
  const data: WhatsAppAutomationSettings | undefined = settings.data;
  return (
    <section className="ui-surface ui-solid space-y-4 p-5" aria-labelledby="whatsapp-automation-title">
      <div>
        <h2 id="whatsapp-automation-title" className="ui-section-title">Automatic messages</h2>
        <p className="ui-hint">
          WhatsApp allows these only within 24 hours of the customer's last message. Outside that window nothing is sent: SEEAKK
          templates are not Meta-approved message templates.
        </p>
      </div>
      {settings.isPending && <p className="ui-hint">Loading...</p>}
      {settings.error && <Alert tone="error">{getWhatsAppErrorText(settings.error)}</Alert>}
      {data && (
        <ul className="divide-y divide-line">
          {AUTOMATIONS.map(({ key, title, hint }) => (
            <li key={key} className="flex items-start gap-4 py-3">
              <div className="min-w-0 flex-1">
                <p id={`automation-${key}`} className="text-sm font-medium text-ink">{title}</p>
                <p id={`automation-${key}-hint`} className="ui-hint">{hint}</p>
                {key !== 'thankYouOnLeadClosed' && data[key] && !data.hasActiveWelcomeTemplate && (
                  <p className="mt-1 text-xs text-amber-800">No Welcome template is active, so nothing is sent yet.</p>
                )}
                {key === 'thankYouOnLeadClosed' && (
                  <div className="mt-2">
                    <label htmlFor="automation-thank-you-template" className="ui-label mb-1 block">Thank You template</label>
                    <select
                      id="automation-thank-you-template"
                      className="ui-input"
                      data-testid="automation-thank-you-template"
                      value={data.thankYouTemplateId ?? ''}
                      disabled={save.isPending || !data.thankYouTemplates.length}
                      onChange={(event) => save.mutate({ thankYouTemplateId: event.target.value || null })}
                    >
                      <option value="">The most recently changed active template</option>
                      {data.thankYouTemplates.map((template) => (
                        <option key={template.id} value={template.id}>{template.name}</option>
                      ))}
                    </select>
                    {data[key] && !data.thankYouTemplates.length && (
                      <p className="mt-1 text-xs text-amber-800">No Thank You template is active, so nothing is sent yet.</p>
                    )}
                  </div>
                )}
              </div>
              <Switch
                checked={data[key]}
                disabled={save.isPending}
                labelledBy={`automation-${key}`}
                describedBy={`automation-${key}-hint`}
                testId={`automation-${key}`}
                onClick={() => save.mutate({ [key]: !data[key] })}
              />
            </li>
          ))}
        </ul>
      )}
      <p className="ui-hint">
        Messages are kept in SEEAKK for {WHATSAPP_RETENTION_DAYS} days and then removed from SEEAKK automatically. WhatsApp keeps its own
        copy; leads and their chats stay.
      </p>
    </section>
  );
};

const copy = (text: string) =>
  navigator.clipboard.writeText(text).then(
    () => toast.success('Copied.'),
    () => toast.error('Could not copy. Select the text and copy it yourself.'),
  );

const WhatsAppSettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const { data, error, isPending, refetch } = useQuery({ queryKey: WHATSAPP_CONNECTION_KEY, queryFn: getWhatsAppConnection });
  const [isEditing, setIsEditing] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const connection = data?.connection;

  const appSync = useMutation({ mutationFn: retryWhatsAppAppSync, onSuccess: (view) => queryClient.setQueryData(WHATSAPP_CONNECTION_KEY, view) });

  const save = (view: WhatsAppConnectionView) => {
    queryClient.setQueryData(WHATSAPP_CONNECTION_KEY, view);
    setIsEditing(false);
    setIsDisconnecting(false);
  };

  return (
    <DashboardLayout>
      <div className="mx-auto w-full max-w-3xl flex-1 space-y-6 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="flex items-center gap-3">
          <div className="ui-kpi-icon">
            <WhatsAppIcon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="ui-page-title">WhatsApp</h1>
            <p className="ui-hint">Receive the messages of your WhatsApp Business number in SEEAKK.</p>
          </div>
        </div>

        {isPending && <p className="ui-hint">Loading...</p>}
        {error && (
          <div className="space-y-3">
            <Alert tone="error">{getWhatsAppErrorText(error)}</Alert>
            <button type="button" className="ui-btn ui-btn-secondary" onClick={() => void refetch()}>
              Try again
            </button>
          </div>
        )}
        {data && !data.serverReady && (
          <Alert tone="warning">WhatsApp is not set up on this server yet. Contact SEEAKK support before you connect a number.</Alert>
        )}

        {data && (
          <section className="ui-surface ui-solid space-y-4 p-5" aria-labelledby="whatsapp-number-title">
            <h2 id="whatsapp-number-title" className="ui-section-title">
              Business number
            </h2>
            {connection && !isEditing ? (
              <>
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  {[
                    ['Number', connection.displayPhoneNumber],
                    ['Name', connection.verifiedName],
                    ['Account ID', connection.businessAccountId],
                    ['Phone number ID', connection.phoneNumberId],
                    ['Connected with', { EMBEDDED_SIGNUP: 'Meta signup', MANUAL: 'IDs and token', MOCK: 'Test mode' }[connection.connectionMethod ?? 'MANUAL']],
                    ['Also used in the WhatsApp Business app', connection.coexistence ? 'Yes (Coexistence)' : 'No'],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-ink-faint">{label}</dt>
                      <dd className="break-words text-ink">{value || '-'}</dd>
                    </div>
                  ))}
                </dl>
                {connection.status === 'TOKEN_INVALID' && (
                  <Alert tone="error">Meta no longer accepts this connection. Choose Change connection and connect the number again.</Alert>
                )}
                {connection.status === 'DISCONNECTED' && (
                  <Alert tone="error">
                    SEEAKK was unlinked from this number in the WhatsApp Business app. Choose Change connection and connect the number again.
                  </Alert>
                )}
                {(connection.appSync === 'PENDING' || connection.appSync === 'EXPIRED') && (
                  <div className="space-y-2" data-testid="whatsapp-app-sync">
                    <Alert tone="warning">
                      {connection.appSync === 'PENDING'
                        ? 'The contacts and recent chats of your phone are not imported yet. Meta allows this only within 24 hours of connecting.'
                        : 'The contacts and recent chats of your phone were not imported within 24 hours. Disconnect SEEAKK in the WhatsApp Business app (Settings, Account, Business Platform), then connect again.'}
                    </Alert>
                    {appSync.error && <Alert tone="error">{getWhatsAppErrorText(appSync.error)}</Alert>}
                    {connection.appSync === 'PENDING' && (
                      <button type="button" className="ui-btn ui-btn-secondary" onClick={() => appSync.mutate()} disabled={appSync.isPending}>
                        {appSync.isPending ? 'Asking Meta...' : 'Import from the phone'}
                      </button>
                    )}
                  </div>
                )}
                {!connection.webhookSubscribed && (
                  <Alert tone="warning">
                    Meta did not confirm that it will send messages to SEEAKK. Choose Change connection and connect again.
                  </Alert>
                )}
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="ui-btn ui-btn-secondary" onClick={() => setIsEditing(true)}>
                    Change connection
                  </button>
                  <button type="button" className="ui-btn ui-btn-danger" onClick={() => setIsDisconnecting(true)}>
                    Disconnect
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                {data.embeddedSignup?.available ? (
                  <>
                    <EmbeddedSignup config={data.embeddedSignup} onSaved={save} />
                    <details className="text-sm">
                      <summary className="cursor-pointer text-ink-soft">Enter the IDs and a token instead</summary>
                      <div className="mt-3">
                        <ConnectForm onSaved={save} />
                      </div>
                    </details>
                  </>
                ) : (
                  <ConnectForm onSaved={save} />
                )}
                {connection && (
                  <button type="button" className="ui-btn ui-btn-secondary" onClick={() => setIsEditing(false)}>
                    Cancel
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {data && <AutomationSection />}
        {data && hasPermission(user, 'WHATSAPP_CHAT_ASSIGN') && <AssignmentSection />}

        {data?.webhookUrl && (
          <section className="ui-surface ui-solid space-y-3 p-5" aria-labelledby="whatsapp-webhook-title">
            <h2 id="whatsapp-webhook-title" className="ui-section-title">
              Webhook address
            </h2>
            <p className="ui-hint">
              Set once by whoever manages the SEEAKK Meta app: under WhatsApp, Configuration, with the server's verify token and the
              "messages" field switched on. Numbers that are also used in the WhatsApp Business app need "smb_message_echoes",
              "smb_app_state_sync", "history" and "account_update" as well.
            </p>
            <div className="flex items-center gap-2">
              <code className="ui-tile min-w-0 flex-1 text-xs break-all">{data.webhookUrl}</code>
              <button type="button" className="ui-icon-btn" aria-label="Copy the webhook address" onClick={() => void copy(data.webhookUrl!)}>
                <Copy size={16} aria-hidden="true" />
              </button>
            </div>
          </section>
        )}
      </div>
      {isDisconnecting && <DisconnectDialog onDone={save} onClose={() => setIsDisconnecting(false)} />}
    </DashboardLayout>
  );
};

export default WhatsAppSettingsPage;
