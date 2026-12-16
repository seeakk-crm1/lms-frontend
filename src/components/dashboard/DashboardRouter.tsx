import React from 'react';
import Dashboard from '../../pages/Dashboard';
import DashboardLayout from './DashboardLayout';
import useAuthStore from '../../store/useAuthStore';
import { hasAnyPermission, isSuperAdmin } from '../../utils/permissions';

type DashboardMode = 'admin' | 'operations' | 'limited';

const getDashboardMode = (): DashboardMode => {
  const user = useAuthStore.getState().user;

  if (isSuperAdmin(user)) {
    return 'admin';
  }

  if (
    hasAnyPermission(user, [
      'USERS_VIEW',
      'ASSIGNED_USERS_VIEW',
      'ROLES_VIEW',
      'DEPARTMENTS_VIEW',
      'SYSTEM_CONFIG',
      'SALARY_CALCULATION_VIEW',
      'SALARY_STAGES_VIEW',
      'SALARY_APPROVALS_VIEW',
    ])
  ) {
    return 'admin';
  }

  if (
    hasAnyPermission(user, [
      'LEADS_VIEW_ALL',
      'LEADS_VIEW_OWN',
      'LEADS_VIEW_TEAM',
      'LEADS_CREATE',
      'REPORTS_VIEW',
      'REPORTS_GENERATE',
      'LOB_ANALYSIS_VIEW',
      'LEAD_APPROVAL_VIEW',
      'DASHBOARD_VIEW_OWN',
      'DASHBOARD_VIEW_ASSIGNED',
      'DASHBOARD_VIEW_ALL',
      'DASHBOARD_VIEW_OWN_OFFICE',
      'DASHBOARD_VIEW_ASSIGNED_OFFICES',
      'DASHBOARD_VIEW_ALL_OFFICES',
    ])
  ) {
    return 'operations';
  }

  return 'limited';
};

const DashboardRouter: React.FC = () => {
  const user = useAuthStore((state) => state.user);
  const mode = getDashboardMode();

  if (mode === 'limited') {
    return (
      <DashboardLayout>
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-5xl p-6 md:p-8">
            <div className="ui-surface border-amber-100 p-8">
              <p className="text-xs font-semibold text-amber-700">Limited Access</p>
              <h1 className="ui-page-title mt-4">Your account is active, but no dashboard modules are assigned yet.</h1>
              <p className="mt-4 max-w-2xl text-sm font-medium leading-7 text-ink-faint">
                We kept onboarding and login intact. This fallback simply prevents empty or unauthorized widgets from rendering until an admin assigns the
                right permissions to {user?.name || 'this account'}.
              </p>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return <Dashboard mode={mode} />;
};

export default DashboardRouter;
