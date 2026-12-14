import React from 'react';
import { CheckCircle2, Clock3 } from 'lucide-react';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import FollowUpList from '../../components/calendar/FollowUpList';
import CompleteFollowUpModal from '../../components/calendar/CompleteFollowUpModal';
import { useCompleteFollowUpMutation, useTodayFollowUpsQuery } from '../../hooks/useFollowUps';
import useFollowupStore from '../../store/followupStore';

const TodayFollowUps: React.FC = () => {
  const { modalOpen, selectedFollowUp, openModal, closeModal } = useFollowupStore();
  const todayQuery = useTodayFollowUpsQuery();
  const completeMutation = useCompleteFollowUpMutation();

  const items = todayQuery.data?.data.items || [];

  return (
    <DashboardLayout>
        <div className="custom-scrollbar relative flex-1 overflow-x-hidden overflow-y-auto p-4 md:p-8">
          <div className="mx-auto max-w-[1420px] space-y-6">
            <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
              <div className="ui-surface p-5">
                <h1 className="ui-page-title">
                  Today&apos;s Follow-up ({items.length} Pending)
                </h1>
                <p className="mt-2 text-sm text-ink-faint">Focus on due interactions and complete them with audit-safe notes.</p>
              </div>

              <div className="ui-surface p-5">
                <div className="flex items-center gap-3">
                  <div className="ui-kpi-icon">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs text-ink-faint">Pending Queue</p>
                    <h2 className="text-3xl font-semibold text-ink">{items.length}</h2>
                  </div>
                </div>
                <p className="mt-3 text-sm text-ink-faint">Complete follow-ups here and they disappear from the pending list instantly.</p>
              </div>
            </div>

            <FollowUpList
              items={items}
              isLoading={todayQuery.isLoading || todayQuery.isFetching}
              emptyTitle="No pending follow-ups for today"
              emptyDescription="You’re clear for now. New due tasks will appear here automatically."
              onComplete={openModal}
            />
          </div>
        </div>

      <CompleteFollowUpModal
        isOpen={modalOpen}
        followUp={selectedFollowUp}
        isSubmitting={completeMutation.isPending}
        onClose={closeModal}
        onSubmit={async (payload) => {
          if (!selectedFollowUp) return;
          await completeMutation.mutateAsync({ id: selectedFollowUp.id, payload });
        }}
      />
    </DashboardLayout>
  );
};

export default TodayFollowUps;
