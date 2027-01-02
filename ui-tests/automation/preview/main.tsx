// Dev-only: the real automation editor and runs page with mocked data. Not part of the app bundle.
//   ?page=create|edit|runs|list|whatsapp|chats|lead|all (all = a list of links)   ?workflow=<key of WORKFLOWS>   ?perm=KEY,KEY instead of a superadmin
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import '../../../src/index.css';
import api from '../../../src/services/api';
import { queryClient } from '../../../src/lib/queryClient';
import useAuthStore from '../../../src/store/useAuthStore';
import CreateWorkflowPage from '../../../src/pages/settings/CreateWorkflowPage';
import AutomationsPage from '../../../src/pages/settings/AutomationsPage';
import WorkflowRunsPage from '../../../src/pages/settings/WorkflowRunsPage';
import WhatsAppSettingsPage from '../../../src/pages/settings/WhatsAppSettingsPage';
import WhatsAppChatsPage from '../../../src/pages/leads/WhatsAppChatsPage';
import LeadViewDrawer from '../../../src/pages/leads/components/LeadViewDrawer';
import useWorkspaceStore from '../../../src/store/useWorkspaceStore';
import { answerWhatsApp, hasConsent, whatsAppChanges } from './whatsapp';

const params = new URLSearchParams(window.location.search);
const page = params.get('page') ?? 'create';
const perm = params.get('perm');
const saved: any[] = [];
(window as any).saved = saved;
(window as any).whatsAppChanges = whatsAppChanges;

const runIf = JSON.stringify([{ rules: [{ field: 'previousStageId', operator: 'Equals', value: 'open' }] }]);
const remark = (extra = {}) => ({ id: 'a1', position: 0, actionType: 'add_remark', actionConfig: '{"remarks":"Hi"}', delaySeconds: 0, runIfConfig: null, ...extra });
const workflow = (extra = {}) => ({ id: 'w1', name: 'Sample flow', triggerType: 'lead.created', triggerConfig: '{}', conditionConfig: '[]', active: false, actions: [remark()], ...extra });
const payment = (extra = {}) => workflow({
  id: 'w3', name: 'Payment reminder', triggerType: 'lead.stage_changed', triggerConfig: '{"stageId":"closed"}',
  actions: [{
    id: 'a3', position: 0, actionType: 'send_whatsapp_template', delaySeconds: 0, runIfConfig: null,
    actionConfig: JSON.stringify({ templateName: 'payment_reminder', language: 'en', variables: { 1: { source: 'name', fallback: 'Customer' }, 2: { source: 'myCompany' }, 3: { source: 'balance' } } }),
  }],
  ...extra,
});
const WORKFLOWS: Record<string, any> = {
  payment: payment(),
  call: workflow({ triggerType: 'telephony.incoming_missed', active: true }),
  runif: workflow({ actions: [remark({ runIfConfig: runIf })] }),
  misplaced: workflow({ actions: [remark({ actionConfig: '{"remarks":"Hi","runIfConfig":"[{\\"rules\\":[{\\"field\\":\\"name\\",\\"operator\\":\\"Equals\\",\\"value\\":\\"\\"}]}]"}' })] }),
  unreadable: workflow({ actions: [remark({ runIfConfig: '{broken' })] }),
  on: workflow({ active: true }),
  quiet: workflow({ triggerType: 'lead.inactive', triggerConfig: '{"amount":45,"unit":"minutes"}', active: true }),
  olddays: workflow({ conditionConfig: '[{"rules":[{"field":"createdAt","operator":"Within Last X Days","value":"2027-01-05"}]}]' }),
};
const at = '2027-01-02T05:00:00.000Z';
const snapshot = JSON.stringify({ triggerType: 'lead.inactive', triggerConfig: '{"amount":2,"unit":"hours"}', actions: [{ actionType: 'add_remark' }, { actionType: 'change_stage' }, { actionType: 'create_followup' }] });
const step = (position: number, status: string, error: string | null = null) => ({ id: `s${position}${status}`, actionId: null, position, status, error, scheduledAt: at });
const RUNS = [
  {
    id: 'run-whatsapp', status: 'RUNNING', error: null,
    workflowSnapshot: JSON.stringify({ triggerType: 'lead.stage_changed', triggerConfig: '{}', actions: [{ actionType: 'send_whatsapp_template' }, { actionType: 'send_whatsapp_template' }] }),
    actionExecutions: [
      step(0, 'SKIPPED', 'Not sent: this customer does not want automatic messages.'),
      step(1, 'WAITING', 'Waiting: WhatsApp messages go out from 9:00 to 20:00. Everything is checked again before it is sent.'),
    ],
  },
  { id: 'run-cancelled', status: 'CANCELLED', error: 'CANCELLED — never ran: this run was waiting from before the January 2027 automation update.', actionExecutions: [step(0, 'COMPLETED'), step(1, 'CANCELLED', 'The lead was deleted.')] },
  { id: 'run-failed', status: 'FAILED', error: 'Aborted workflow chain because step position 1 failed: No reason', actionExecutions: [step(0, 'SKIPPED', 'The "Run only if" conditions were not met.'), step(1, 'FAILED', 'No reason'), step(2, 'CANCELLED', 'Not run: an earlier step failed.')] },
].map((run) => ({ createdAt: at, workflowSnapshot: snapshot, ...run }));
const META = {
  stages: [
    { id: 'open', name: 'Open', isLOB: false, hasRequiredRules: false },
    { id: 'closed', name: 'Closed', isLOB: false, isClosed: true, hasRequiredRules: false },
    { id: 'lost', name: 'Lost', isLOB: true, isClosed: true, hasRequiredRules: false },
    { id: 'quoted', name: 'Quoted', isLOB: false, hasRequiredRules: true },
  ],
  sources: [], users: [{ id: 'u1', name: 'Asha' }], departments: [], offices: [],
};

const LEAD = { id: 'l1', name: 'Anjali Nair', phone: '+919000000001', email: null, totalAmount: 150000, expectedRevenue: 0, createdAt: at, updatedAt: at, stage: { id: 'closed', name: 'Closed' }, followUps: [], lobLogs: [] } as any;

// Answers inside the browser; no request leaves it
api.defaults.adapter = async (config) => {
  const path = config.url ?? '';
  let data: any = [];
  if (path.startsWith('/integrations/whatsapp')) data = answerWhatsApp(path, config.method ?? 'get', config.data ? JSON.parse(config.data) : undefined);
  else if (path === '/leads/l1') data = LEAD;
  else if (path.endsWith('/meta')) data = META;
  else if (path.endsWith('/runs')) data = RUNS;
  else if (path === '/settings/automations') data = [WORKFLOWS.payment, WORKFLOWS.quiet, { ...WORKFLOWS.on, id: 'w2' }];
  else if (path.startsWith('/settings/automations/')) data = path.includes('/w3') ? WORKFLOWS.payment : WORKFLOWS[params.get('workflow') ?? 'on'];
  if (path === '/settings/automations/w3/status') {
    const { active } = JSON.parse(config.data);
    if (active && !hasConsent()) {
      const message = 'Before a workflow can send WhatsApp messages, confirm in Settings > WhatsApp that your customers agreed to receive them.';
      throw Object.assign(new Error(message), { config, response: { status: 422, data: { success: false, message }, config, headers: {} } });
    }
    WORKFLOWS.payment.active = active;
  }
  if (path.startsWith('/settings/automations') && (config.method === 'post' || config.method === 'put')) {
    saved.push(JSON.parse(config.data));
    data = {};
  }
  return { data: { success: true, data }, status: 200, statusText: 'OK', headers: {}, config };
};

useAuthStore.setState({
  isAuthenticated: true,
  user: {
    id: 'preview', name: 'Preview User', email: 'preview@example.test', role: { id: 'r', name: perm === null ? 'superadmin' : 'manager', status: 'ACTIVE' },
    permissions: (perm ?? '').split(','), isOnboarded: true, isActive: true, workspaceId: 'ws', workspace: { id: 'ws', companyName: 'Sample Company' },
  } as any,
});

useWorkspaceStore.setState({ currencyLocale: 'INR' } as any);

const LINKS = [['/create', 'New workflow'], ['/edit/w3', 'Payment reminder workflow'], ['/list', 'Workflow list'], ['/runs/w1', 'Runs'], ['/settings/whatsapp', 'WhatsApp settings'], ['/chats?chat=c1', 'WhatsApp chat'], ['/lead', 'Lead']];
const Menu = () => (
  <nav aria-label="Preview" className="fixed bottom-3 left-1/2 z-[9999] flex max-w-[95vw] -translate-x-1/2 flex-wrap justify-center gap-x-3 gap-y-1 rounded-xl bg-gray-900 px-4 py-2 text-xs text-white shadow-lg">
    <b>Preview with made-up data:</b>
    {LINKS.map(([to, label]) => <Link key={to} to={to} className="underline">{label}</Link>)}
  </nav>
);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <Toaster />
    <MemoryRouter initialEntries={[{ create: '/create', edit: '/edit/w1', runs: '/runs/w1', list: '/list', whatsapp: '/settings/whatsapp', chats: '/chats?chat=c1', lead: '/lead', all: '/settings/whatsapp' }[page] ?? '/create']}>
      {page === 'all' && <Menu />}
      <Routes>
        <Route path="/create" element={<CreateWorkflowPage />} />
        <Route path="/edit/:id" element={<CreateWorkflowPage />} />
        <Route path="/list" element={<AutomationsPage />} />
        <Route path="/runs/:id" element={<WorkflowRunsPage />} />
        <Route path="/settings/automations" element={<AutomationsPage />} />
        <Route path="/settings/automations/create" element={<CreateWorkflowPage />} />
        <Route path="/settings/automations/edit/:id" element={<CreateWorkflowPage />} />
        <Route path="/settings/automations/runs/:id" element={<WorkflowRunsPage />} />
        <Route path="/settings/whatsapp" element={<WhatsAppSettingsPage />} />
        <Route path="/chats" element={<WhatsAppChatsPage />} />
        <Route path="/lead" element={<main><LeadViewDrawer isOpen lead={LEAD} onClose={() => undefined} /></main>} />
        <Route path="*" element={<main>Workflow list</main>} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
