// Dev-only preview of the Lead Quality section with mocked data. Not part of the app bundle (see vite.config.ts here).
import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import '../../../src/index.css';
import api from '../../../src/services/api';
import { queryClient } from '../../../src/lib/queryClient';
import useAuthStore from '../../../src/store/useAuthStore';
import { useWorkspaceStore } from '../../../src/store/useWorkspaceStore';
import MetaLeadQualitySection from '../../../src/components/meta/MetaLeadQualitySection';
import { installMockCapi } from './mockCapi';

installMockCapi(api);
const params = new URLSearchParams(window.location.search);
const permissions = (params.get('perm') ?? 'LEAD_SOURCES_VIEW').split(',');
useAuthStore.setState({
  isAuthenticated: true,
  user: {
    id: 'preview-user',
    name: 'Preview User',
    email: 'preview@example.test',
    role: { id: 'role-1', name: 'manager', status: 'ACTIVE' },
    permissions,
    isOnboarded: true,
    isActive: true,
    workspaceId: 'workspace-1',
    workspace: { id: 'workspace-1', companyName: 'Sample Company' },
  } as any,
});
useWorkspaceStore.setState({ timeZone: 'Asia/Kolkata', language: 'en-IN' } as any);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <main className="ui-backdrop min-h-screen p-4 sm:p-6">
          <div className="mx-auto max-w-5xl">
            <MetaLeadQualitySection />
          </div>
        </main>
        <Toaster position="bottom-right" />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
