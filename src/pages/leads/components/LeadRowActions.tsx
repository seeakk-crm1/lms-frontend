import React from 'react';
import { Archive, History, Mail, MoreHorizontal, Pencil, Share2 } from 'lucide-react';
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

const iconButtonClass = 'ui-icon-btn h-8 w-8';
// Four actions fit next to the owner's name on a desktop card; phone cards are wider.
const compactSize = 'sm:h-7 sm:w-7';

/** Actions of one lead, used by the table rows and the pipeline cards. */
const LeadRowActions: React.FC<LeadRowActionsProps> = ({ lead, contact, onEdit, onHistory, onDelete, compact = false }) => {
  if (lead.deletedAt) {
    return (
      <span className="rounded-[4px] bg-gray-100 px-1.5 py-0.5 text-xs font-medium text-ink-soft">
        Archived
      </span>
    );
  }

  const buttonClass = compact ? `${iconButtonClass} ${compactSize}` : iconButtonClass;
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
        className={compact ? compactSize : undefined}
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
        className={`h-8 w-8 ${compact ? compactSize : ''}`}
        onInitiate={contact.startCall}
      />
      {!compact && lead.email && (
        <a href={`mailto:${lead.email}`} title={`Email ${lead.email}`} aria-label={`Email ${lead.name}`} className={buttonClass}>
          <Mail className="h-4 w-4" aria-hidden="true" />
        </a>
      )}
      {!compact && contact.canShareContact && (
        <button
          type="button"
          onClick={() => contact.openShare(lead)}
          title={`Share Contact: ${lead.name}`}
          className={buttonClass}
          aria-label={`Share Contact for ${lead.name}`}
        >
          <Share2 className="h-4 w-4" />
        </button>
      )}
      <button
        type="button"
        onClick={() => onEdit(lead)}
        title={`Edit ${lead.name}`}
        className={buttonClass}
        aria-label={`Edit ${lead.name}`}
      >
        <Pencil className="h-4 w-4" />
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
              className={buttonClass}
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
            className={buttonClass}
            aria-label={`History for ${lead.name}`}
          >
            <History className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(lead)}
            title={`Archive ${lead.name}`}
            className={buttonClass}
            aria-label={`Archive ${lead.name}`}
          >
            <Archive className="h-4 w-4" />
          </button>
        </>
      )}
    </>
  );
};

export default LeadRowActions;
