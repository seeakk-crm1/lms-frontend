// Dev-only: the real dashboard page with mocked data (mockApi.ts). Not part of the app bundle.
//   ?perm=KEY,KEY   the viewer's permissions instead of a superadmin    ?scenario=ok|empty|error|slow|nobody
//   ?fail=all,parts,capacity,users,pipelines   what cannot be loaded    ?released   figures from before the filter fixes
import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import '../../../src/index.css';
import api from '../../../src/services/api';
import { queryClient } from '../../../src/lib/queryClient';
import useAuthStore from '../../../src/store/useAuthStore';
import useDashboardStore from '../../../src/store/useDashboardStore';
import { useWorkspaceStore } from '../../../src/store/useWorkspaceStore';
import { followReducedMotionSetting } from '../../../src/utils/reducedMotion';
import Dashboard from '../../../src/pages/Dashboard';
import { installMockApi } from './mockApi';

installMockApi(api);
followReducedMotionSetting();
const perm = new URLSearchParams(window.location.search).get('perm');
useAuthStore.setState({
  isAuthenticated: true,
  user: {
    id: 'preview-user',
    name: 'Preview User',
    email: 'preview@example.test',
    role: { id: 'role-1', name: perm === null ? 'superadmin' : 'manager', status: 'ACTIVE' },
    permissions: ['DASHBOARD_VIEW_ALL', ...(perm ?? 'LEADS_VIEW_ALL,DASHBOARD_TEAM_PERFORMANCE,VIEW_TOTAL_REVENUE').split(',')],
    isOnboarded: true,
    isActive: true,
    workspaceId: 'workspace-1',
    workspace: { id: 'workspace-1', companyName: 'Sample Company' },
  } as any,
});
useWorkspaceStore.setState({ timeZone: 'Asia/Kolkata', language: 'en-IN', currencyLocale: 'INR' } as any);
(window as any).dashboardStore = useDashboardStore;

const LeadsPlaceholder: React.FC = () => {
  const { state } = useLocation();
  return <main className="p-8">Leads page would open lead: {(state as { openLeadId?: string } | null)?.openLeadId}</main>;
};

ReactDOM.createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <Routes>
        <Route path="/leads" element={<LeadsPlaceholder />} />
        <Route path="*" element={<Dashboard mode="admin" />} />
      </Routes>
    </BrowserRouter>
  </QueryClientProvider>,
);
