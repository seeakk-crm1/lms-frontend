import React, { useMemo, useState } from 'react';
import { CallOutcomeModal } from '../../../components/calls/CallOutcomeModal';
import ShareLeadContactModal from '../../../components/common/ShareLeadContactModal';
import { LEAD_WHATSAPP_PERMISSIONS } from '../../../constants/whatsappPermissions';
import { useCallTracking } from '../../../hooks/useCallTracking';
import useAuthStore from '../../../store/useAuthStore';
import type { LeadListItem } from '../../../types/lead.types';
import { hasAnyPermission } from '../../../utils/permission.util';

export interface LeadContactDialogs {
  canShareContact: boolean;
  openShare: (lead: LeadListItem) => void;
  startCall: ReturnType<typeof useCallTracking>['startCall'];
}

/** Call tracking and contact sharing for a set of leads. Render `dialogs` once next to them. */
export const useLeadContactDialogs = (): { contact: LeadContactDialogs; dialogs: React.ReactNode } => {
  const callTracking = useCallTracking();
  const permissions = useAuthStore((s) => s.user?.permissions || []);
  const canShareContact = useMemo(
    () => hasAnyPermission(permissions, [...LEAD_WHATSAPP_PERMISSIONS]),
    [permissions],
  );
  const [shareLead, setShareLead] = useState<LeadListItem | null>(null);

  const { startCall } = callTracking;
  const contact = useMemo(() => ({ canShareContact, openShare: setShareLead, startCall }), [canShareContact, startCall]);

  return {
    contact,
    dialogs: (
      <>
        {callTracking.isModalOpen && callTracking.activeSession && (
          <CallOutcomeModal
            isOpen={callTracking.isModalOpen}
            onClose={callTracking.closeModal}
            callSessionId={callTracking.activeSession.callSessionId}
            leadId={callTracking.activeSession.leadId}
            leadName={callTracking.activeSession.leadName}
            leadPhone={callTracking.activeSession.leadPhone}
            sourceContext={callTracking.activeSession.sourceContext as any}
            currentStageName={callTracking.activeSession.currentStageName}
            currentSubstageName={callTracking.activeSession.currentSubstageName}
          />
        )}

        <ShareLeadContactModal
          isOpen={Boolean(shareLead)}
          lead={shareLead}
          onClose={() => setShareLead(null)}
          source="All Leads"
        />
      </>
    ),
  };
};
