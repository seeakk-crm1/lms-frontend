import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import useAuthStore from '../../store/useAuthStore';
import { hasPermission } from '../../utils/permissions';
import { getLeadOptOut, LEAD_OPT_OUT_KEY, setLeadOptOut } from '../../services/whatsappAutomation.api';
import OptOutControl from './OptOutControl';

/** In the lead's details, for users of the WhatsApp inbox. Nothing is shown without the module or a usable number. */
const LeadOptOutSection: React.FC<{ leadId: string; phone?: string | null }> = ({ leadId, phone }) => {
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const canView = hasPermission(user, 'WHATSAPP_CHAT_VIEW');
  const { data } = useQuery({ queryKey: [...LEAD_OPT_OUT_KEY, leadId, phone], queryFn: () => getLeadOptOut(leadId), enabled: canView && Boolean(phone), retry: false });
  const canChange = hasPermission(user, 'WHATSAPP_CHAT_REPLY');
  if (!data?.available || (!data.optedOut && !canChange)) return null;
  return (
    <section className="ui-surface ui-solid px-4 py-4">
      <h3 className="ui-section-title mb-2">WhatsApp</h3>
      <OptOutControl
        optedOut={data.optedOut}
        canChange={canChange}
        save={(optedOut) => setLeadOptOut(leadId, optedOut)}
        onSaved={() => void queryClient.invalidateQueries({ queryKey: LEAD_OPT_OUT_KEY })}
      />
    </section>
  );
};

export default LeadOptOutSection;
