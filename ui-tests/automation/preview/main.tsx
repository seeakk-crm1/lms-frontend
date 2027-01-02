// Dev-only: the real automation editor and runs page with mocked data. Not part of the app bundle.
//   ?page=create|edit|runs|list   ?workflow=<key of WORKFLOWS>   ?perm=KEY,KEY instead of a superadmin
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import '../../../src/index.css';
import api from '../../../src/services/api';
import { queryClient } from '../../../src/lib/queryClient';
import useAuthStore from '../../../src/store/useAuthStore';
import CreateWorkflowPage from '../../../src/pages/settings/CreateWorkflowPage';
import AutomationsPage from '../../../src/pages/settings/AutomationsPage';
import WorkflowRunsPage from '../../../src/pages/settings/WorkflowRunsPage';

const params = new URLSearchParams(window.location.search);
const page = params.get('page') ?? 'create';
const perm = params.get('perm');
const saved: any[] = [];
(window as any).saved = saved;

const runIf = JSON.stringify([{ rules: [{ field: 'previousStageId', operator: 'Equals', value: 'open' }] }]);
const remark = (extra = {}) => ({ id: 'a1', position: 0, actionType: 'add_remark', actionConfig: '{"remarks":"Hi"}', delaySeconds: 0, runIfConfig: null, ...extra });
const workflow = (extra = {}) => ({ id: 'w1', name: 'Sample flow', triggerType: 'lead.created', triggerConfig: '{}', conditionConfig: '[]', active: false, actions: [remark()], ...extra });
const WORKFLOWS: Record<string, any> = {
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
  { id: 'run-cancelled', status: 'CANCELLED', error: 'CANCELLED — never ran: this run was waiting from before the January 2027 automation update.', actionExecutions: [step(0, 'COMPLETED'), step(1, 'CANCELLED', 'The lead was deleted.')] },
  { id: 'run-failed', status: 'FAILED', error: 'Aborted workflow chain because step position 1 failed: No reason', actionExecutions: [step(0, 'SKIPPED', 'The "Run only if" conditions were not met.'), step(1, 'FAILED', 'No reason'), step(2, 'CANCELLED', 'Not run: an earlier step failed.')] },
].map((run) => ({ ...run, createdAt: at, workflowSnapshot: snapshot }));
const META = {
  stages: [
    { id: 'open', name: 'Open', isLOB: false, hasRequiredRules: false },
    { id: 'lost', name: 'Lost', isLOB: true, hasRequiredRules: false },
    { id: 'quoted', name: 'Quoted', isLOB: false, hasRequiredRules: true },
  ],
  sources: [], users: [{ id: 'u1', name: 'Asha' }], departments: [], offices: [],
};

// Answers inside the browser; no request leaves it
api.defaults.adapter = async (config) => {
  const path = config.url ?? '';
  let data: any = [];
  if (path.endsWith('/meta')) data = META;
  else if (path.endsWith('/runs')) data = RUNS;
  else if (path === '/settings/automations') data = [WORKFLOWS.quiet, { ...WORKFLOWS.on, id: 'w2' }];
  else if (path.startsWith('/settings/automations/')) data = WORKFLOWS[params.get('workflow') ?? 'on'];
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

ReactDOM.createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <Toaster />
    <MemoryRouter initialEntries={[{ create: '/create', edit: '/edit/w1', runs: '/runs/w1', list: '/list' }[page] ?? '/create']}>
      <Routes>
        <Route path="/create" element={<CreateWorkflowPage />} />
        <Route path="/edit/:id" element={<CreateWorkflowPage />} />
        <Route path="/list" element={<AutomationsPage />} />
        <Route path="/runs/:id" element={<WorkflowRunsPage />} />
        <Route path="*" element={<main>Workflow list</main>} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
