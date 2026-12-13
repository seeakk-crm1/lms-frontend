import React from 'react';
import { Archive, History, MoreHorizontal, Pencil, Share2 } from 'lucide-react';
import AnchoredMenu from '../../../components/common/AnchoredMenu';
import WhatsAppActionButton from '../../../components/common/WhatsAppActionButton';
import { CallButton } from '../../../components/calls/CallButton';
import { LEAD_WHATSAPP_PERMISSIONS } from '../../../constants/whatsappPermissions';
import type { LeadListItem } from '../../../types/lead.types';
import type { LeadContactDialogs } from './useLeadContactDialogs';

interface LeadRowActionsProps {
  lead: LeadListItem;
  contact: LeadContactDialogs;
  onEdit: (lead: LeadListItem) => void;
  onHistory: (lead: LeadListItem) => void;
  onDelete: (lead: LeadListItem) => void;
  /** Puts Share, History and Archive in a "⋯" menu. */
  compact?: boolean;
}

const iconButtonClass = 'h-7 w-7 flex items-center justify-center rounded-lg text-gray-400 transition-colors';

/** Actions of one lead, used by the table rows and the pipeline cards. */
const LeadRowActions: React.FC<LeadRowActionsProps> = ({ lead, contact, onEdit, onHistory, onDelete, compact = false }) => {
  if (lead.deletedAt) {
    return (
      <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gray-500">
        Archived
      </span>
    );
  }

  const moreActions = [
    ...(contact.canShareContact
      ? [{ value: 'share', label: 'Share contact', run: contact.openShare }]
      : []),
    { value: 'history', label: 'History', run: onHistory },
    { value: 'archive', label: 'Archive', run: onDelete },
  ];

  return (
    <>
      <WhatsAppActionButton
        phone={lead.phone}
        lead={lead}
        source="Lead List"
        variant="table"
        stopPropagation
        requiredPermissions={LEAD_WHATSAPP_PERMISSIONS}
        audit={{
          entityType: 'Lead',
          entityId: lead.id,
          entityName: lead.name,
        }}
      />
      <CallButton
        leadId={lead.id}
        leadName={lead.name}
        phone={lead.phone}
        sourceContext="ALL_LEADS"
        currentStageName={lead.stage?.name}
        size="sm"
        variant="icon"
        onInitiate={contact.startCall}
      />
      {!compact && contact.canShareContact && (
        <button
          type="button"
          onClick={() => contact.openShare(lead)}
          title={`Share Contact: ${lead.name}`}
          className={`${iconButtonClass} hover:text-emerald-600 hover:bg-emerald-50 cursor-pointer`}
          aria-label={`Share Contact for ${lead.name}`}
        >
          <Share2 className="h-3.5 w-3.5" />
        </button>
      )}
      <button
        type="button"
        onClick={() => onEdit(lead)}
        title={`Edit ${lead.name}`}
        className={`${iconButtonClass} hover:text-blue-600 hover:bg-blue-50`}
        aria-label={`Edit ${lead.name}`}
      >
        <Pencil className="h-3.5 w-3.5" />
      </button>
      {compact ? (
        <AnchoredMenu
          label="More actions"
          options={moreActions}
          onSelect={(value) => moreActions.find((action) => action.value === value)?.run(lead)}
        >
          {(trigger) => (
            <button
              {...trigger}
              title="More actions"
              className={`${iconButtonClass} cursor-pointer hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500`}
              aria-label={`More actions for ${lead.name}`}
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </AnchoredMenu>
      ) : (
        <>
          <button
            type="button"
            onClick={() => onHistory(lead)}
            title={`History for ${lead.name}`}
            className={`${iconButtonClass} hover:text-indigo-600 hover:bg-indigo-50`}
            aria-label={`History for ${lead.name}`}
          >
            <History className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(lead)}
            title={`Archive ${lead.name}`}
            className={`${iconButtonClass} hover:text-amber-600 hover:bg-amber-50`}
            aria-label={`Archive ${lead.name}`}
          >
            <Archive className="h-3.5 w-3.5" />
          </button>
        </>
      )}
    </>
  );
};

export default LeadRowActions;
