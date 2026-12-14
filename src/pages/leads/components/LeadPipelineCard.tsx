import React, { memo } from 'react';
import { Star } from 'lucide-react';
import type { LeadListItem } from '../../../types/lead.types';
import { STANDARD_TABLE_COLUMNS, type ColumnDefinition } from '../../../types/leadColumns.types';
import { formatCurrency } from '../../../utils/currency';
import StageChip from '../../../components/common/StageChip';
import { formatPhoneWithFlag } from '../../../utils/phoneUtils';
import FollowUpBadge from './FollowUpBadge';
import LeadInlineCell, { type LeadInlineCellEdit } from './LeadInlineCell';
import LeadRowActions from './LeadRowActions';
import type { LeadContactDialogs } from './useLeadContactDialogs';

export interface LeadPipelineCardActions {
  getCellEdit: (lead: LeadListItem, column: ColumnDefinition) => LeadInlineCellEdit | undefined;
  onView: (lead: LeadListItem) => void;
  onToggleStar: (lead: LeadListItem) => void;
  onEdit: (lead: LeadListItem) => void;
  onHistory: (lead: LeadListItem) => void;
  onDelete: (lead: LeadListItem) => void;
}

interface LeadPipelineCardProps extends LeadPipelineCardActions {
  lead: LeadListItem;
  contact: LeadContactDialogs;
  /** False on phones, where cards are not dragged. */
  isDragEnabled: boolean;
  canDrag: boolean;
  isDragging: boolean;
  onDragStart: (event: React.DragEvent<HTMLElement>, leadId: string) => void;
  onDragEnd: () => void;
}

const findColumn = (key: string) => STANDARD_TABLE_COLUMNS.find((column) => column.key === key)!;
const STAGE_COLUMN = findColumn('lead_stage');
const ASSIGNEE_COLUMN = findColumn('assigned_to');

const LeadPipelineCard: React.FC<LeadPipelineCardProps> = ({
  lead,
  contact,
  isDragEnabled,
  canDrag,
  isDragging,
  onDragStart,
  onDragEnd,
  getCellEdit,
  onView,
  onToggleStar,
  onEdit,
  onHistory,
  onDelete,
}) => {
  const contactLine = [lead.companyName, lead.phone && formatPhoneWithFlag(lead.phone)].filter(Boolean).join(' · ');

  const stageEdit = getCellEdit(lead, STAGE_COLUMN);

  const renderEditable = (column: ColumnDefinition, edit: LeadInlineCellEdit | undefined, content: React.ReactNode) => {
    if (!edit) return content;
    return (
      <LeadInlineCell fieldLabel={column.label} leadName={lead.name} edit={edit}>
        {content}
      </LeadInlineCell>
    );
  };

  return (
    <article
      onClick={() => onView(lead)}
      aria-label={lead.name}
      aria-busy={stageEdit?.isSaving}
      draggable={isDragEnabled && canDrag}
      onDragStart={(event) => onDragStart(event, lead.id)}
      onDragEnd={onDragEnd}
      title={
        isDragEnabled && lead.approvalState === 'PENDING'
          ? 'Waiting for stage approval, so this lead cannot be moved yet'
          : undefined
      }
      className={`cursor-pointer space-y-2 rounded-control border border-line bg-white p-3 transition-colors hover:border-emerald-600 ${
        isDragging || stageEdit?.isSaving ? 'opacity-60' : ''
      }`}
    >
      <div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onToggleStar(lead);
            }}
            className={`shrink-0 cursor-pointer rounded-md p-0.5 transition-colors hover:bg-amber-50 ${
              lead.isStarred ? 'text-amber-500' : 'text-gray-300 hover:text-amber-500'
            }`}
            aria-label={lead.isStarred ? `Unstar ${lead.name}` : `Star ${lead.name}`}
            title={lead.isStarred ? 'Unstar lead' : 'Star lead'}
          >
            <Star className={`h-3.5 w-3.5 ${lead.isStarred ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onView(lead);
            }}
            title={lead.name}
            className="min-w-0 flex-1 cursor-pointer truncate rounded text-left text-sm font-medium text-ink hover:text-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            {lead.name}
          </button>
          <span className="shrink-0 text-sm font-medium text-ink tabular-nums">{formatCurrency(lead.totalAmount || 0)}</span>
        </div>
        <p className="mt-0.5 truncate text-xs text-ink-soft" title={contactLine || undefined}>
          {contactLine || 'No phone'}
        </p>
        <p className="truncate text-xs text-ink-faint">{lead.source?.name || 'Unknown'}</p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <FollowUpBadge value={lead.nextFollowUpAt} />
        {lead.approvalState === 'PENDING' && (
          <span className="rounded-control bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800">
            Approval pending
          </span>
        )}
      </div>

      <div>
        {renderEditable(
          STAGE_COLUMN,
          stageEdit,
          <StageChip name={lead.stage?.name} color={lead.stage?.color} />,
        )}
      </div>

      <div className="flex items-center justify-between gap-1 border-t border-line pt-1.5">
        <div className="min-w-0">
          {renderEditable(
            ASSIGNEE_COLUMN,
            getCellEdit(lead, ASSIGNEE_COLUMN),
            <span className="block truncate text-xs text-gray-700">
              {lead.assignedTo?.displayName || 'Unassigned'}
            </span>,
          )}
        </div>
        {/* Dialogs opened from here are portals, whose clicks would otherwise also open the lead. */}
        <div
          className="flex shrink-0 items-center"
          onClick={(event) => event.stopPropagation()}
        >
          <LeadRowActions
            lead={lead}
            contact={contact}
            onEdit={onEdit}
            onHistory={onHistory}
            onDelete={onDelete}
            compact
          />
        </div>
      </div>
    </article>
  );
};

export default memo(LeadPipelineCard);
