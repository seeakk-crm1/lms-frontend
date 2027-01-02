import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import { 
  Plus, Play, ToggleLeft, ToggleRight, Trash2, Edit3, 
  Settings2, Activity, Zap, HelpCircle 
} from 'lucide-react';
import { 
  getWorkflows, 
  toggleWorkflowStatus, 
  deleteWorkflow, 
  AutomationWorkflow 
} from '../../services/automation.api';
import { describeInactivity } from '../../utils/automationTrigger';
import toast from 'react-hot-toast';

export const AutomationsPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: workflows = [], isLoading, error } = useQuery<AutomationWorkflow[]>({
    queryKey: ['automation-workflows'],
    queryFn: getWorkflows,
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => 
      toggleWorkflowStatus(id, active),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automation-workflows'] });
      toast.success('Workflow status updated successfully');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to update status');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: deleteWorkflow,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automation-workflows'] });
      toast.success('Workflow deleted successfully');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to delete workflow');
    }
  });

  const handleToggle = (id: string, currentStatus: boolean) => {
    toggleMutation.mutate({ id, active: !currentStatus });
  };

  const handleDelete = (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete the workflow "${name}"?`)) {
      deleteMutation.mutate(id);
    }
  };

  const getTriggerLabel = (triggerType: string) => {
    switch (triggerType) {
      case 'lead.created':
        return 'Lead Created';
      case 'lead.updated':
        return 'Lead Updated';
      case 'lead.stage_changed':
        return 'Lead Stage Changed';
      case 'lead.assigned':
        return 'Lead Assigned/Reassigned';
      case 'followup.created':
        return 'Follow-Up Created';
      case 'followup.completed':
        return 'Follow-Up Completed';
      default:
        return triggerType;
    }
  };

  return (
    <DashboardLayout>
      <div className="flex-1 overflow-x-hidden overflow-y-auto custom-scrollbar relative p-4 md:p-8">
        {isLoading ? (
          <div className="flex h-96 items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent"></div>
          </div>
        ) : error ? (
          <div className="rounded-control bg-red-50 p-6 text-red-700">
            <h3 className="ui-section-title">Error loading workflows</h3>
            <p className="text-sm">Please make sure you have the required permissions.</p>
          </div>
        ) : (
          <div>
            {/* Header */}
            <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h1 className="ui-page-title flex items-center gap-2">
                  <Zap className="h-6 w-6 text-emerald-800" />
                  Workflow Automations
                </h1>
                <p className="text-sm text-ink-faint mt-1">
                  Build event-driven rules to automate lead assignment, follow-ups, and notifications.
                </p>
              </div>

              <button
                onClick={() => navigate('/settings/automations/create')}
                className="ui-btn ui-btn-primary"
              >
                <Plus className="h-4 w-4" />
                Create Workflow
              </button>
            </div>

            {/* Stats Quick Grid */}
            <div className="ui-stats mb-6 sm:grid-cols-3">
              <div className="ui-surface p-5">
                <div className="text-xs font-medium text-ink-faint">Total Workflows</div>
                <div className="mt-2 text-2xl font-semibold text-ink">{workflows.length}</div>
              </div>
              <div className="ui-surface p-5">
                <div className="text-xs font-medium text-ink-faint">Active Workflows</div>
                <div className="mt-2 text-2xl font-semibold text-emerald-800">
                  {workflows.filter(w => w.active).length}
                </div>
              </div>
              <div className="ui-surface p-5">
                <div className="text-xs font-medium text-ink-faint">Total Executions</div>
                <div className="mt-2 text-2xl font-semibold text-ink">
                  {workflows.reduce((acc, curr) => acc + (curr._count?.executions || 0), 0)}
                </div>
              </div>
            </div>

            {/* Main List */}
            {workflows.length === 0 ? (
              <div className="rounded-control border border-dashed border-gray-300 bg-canvas py-12 px-4 text-center">
                <Zap className="mx-auto h-12 w-12 text-gray-300 mb-3" />
                <h3 className="ui-section-title">No Automations Configured</h3>
                <p className="text-sm text-ink-faint mt-1 max-w-md mx-auto">
                  Get started by creating your first workflow to automate lead handoffs, triggers, and calendar schedules.
                </p>
                <button
                  onClick={() => navigate('/settings/automations/create')}
                  className="ui-btn ui-btn-primary mt-4"
                >
                  <Plus className="h-4 w-4" />
                  Create Your First Workflow
                </button>
              </div>
            ) : (
              <div>
                <div className="overflow-x-auto">
                  <table className="ui-table">
                    <thead>
                      <tr>
                        <th className="ui-th">Workflow Name / Details</th>
                        <th className="ui-th">Trigger Event</th>
                        <th className="ui-th">Steps / Actions</th>
                        <th className="ui-th">Runs</th>
                        <th className="ui-th">Status</th>
                        <th className="ui-th text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {workflows.map((flow) => (
                        <tr key={flow.id}>
                          <td className="ui-td">
                            <div className="font-semibold text-ink">{flow.name}</div>
                            {flow.description && (
                              <div className="text-xs text-ink-faint mt-1 max-w-sm truncate">{flow.description}</div>
                            )}
                          </td>
                          <td className="ui-td">
                            <span className="ui-chip">
                              {describeInactivity(flow.triggerType, flow.triggerConfig) || getTriggerLabel(flow.triggerType)}
                            </span>
                          </td>
                          <td className="ui-td">
                            <span className="font-medium text-emerald-800">
                              {flow.actions?.length || 0} step{flow.actions?.length !== 1 ? 's' : ''}
                            </span>
                          </td>
                          <td className="ui-td">
                            <button
                              onClick={() => navigate(`/settings/automations/runs/${flow.id}`)}
                              className="inline-flex items-center gap-1 text-ink-faint hover:text-emerald-700 transition-colors"
                            >
                              <Activity className="h-4 w-4" />
                              <span className="font-medium">{flow._count?.executions || 0}</span>
                            </button>
                          </td>
                          <td className="ui-td">
                            <button
                              onClick={() => handleToggle(flow.id, flow.active)}
                                aria-label={`${flow.active ? 'Deactivate' : 'Activate'} ${flow.name}`}
                              className="rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                            >
                              {flow.active ? (
                                <ToggleRight className="h-8 w-8 text-emerald-800" />
                              ) : (
                                <ToggleLeft className="h-8 w-8 text-ink-faint" />
                              )}
                            </button>
                          </td>
                          <td className="ui-td text-right">
                            <div className="flex justify-end gap-2">
                              <button
                                onClick={() => navigate(`/settings/automations/edit/${flow.id}`)}
                                className="ui-icon-btn"
                                title="Edit Workflow"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(flow.id, flow.name)}
                                className="ui-icon-btn hover:bg-red-50 hover:text-red-700"
                                title="Delete Workflow"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AutomationsPage;
