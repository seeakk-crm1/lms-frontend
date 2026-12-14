import React from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import AnchoredMenu, { type AnchoredMenuOption } from '../../../components/common/AnchoredMenu';

export interface LeadInlineCellEdit {
  options: AnchoredMenuOption[];
  value?: string;
  onSelect?: (value: string) => void;
  /** Given only when the field may be emptied. */
  onClear?: () => void;
  multiple?: React.ComponentProps<typeof AnchoredMenu>['multiple'];
  notice?: string;
  isSaving: boolean;
}

interface LeadInlineCellProps {
  fieldLabel: string;
  leadName: string;
  edit: LeadInlineCellEdit;
  children: React.ReactNode;
}

/** A table cell value followed by a small ▾ that changes it. */
const LeadInlineCell: React.FC<LeadInlineCellProps> = ({ fieldLabel, leadName, edit, children }) => {
  const { isSaving, ...menu } = edit;

  return (
    <div className="flex items-center gap-1" aria-busy={isSaving}>
      <div className="min-w-0">{children}</div>
      <AnchoredMenu label={fieldLabel} {...menu}>
        {(trigger, isOpen) => (
          <button
            {...trigger}
            // Not `disabled`: the button keeps keyboard focus while the change is saved.
            aria-disabled={isSaving}
            onClick={(event) => {
              if (isSaving) event.stopPropagation();
              else trigger.onClick(event);
            }}
            onKeyDown={(event) => {
              if (!isSaving) trigger.onKeyDown(event);
            }}
            aria-label={isSaving ? `Saving ${fieldLabel} for ${leadName}` : `Change ${fieldLabel} for ${leadName}`}
            title={isSaving ? 'Saving…' : `Change ${fieldLabel}`}
            className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              isSaving
                ? 'cursor-wait text-emerald-700'
                : isOpen
                  ? 'cursor-pointer bg-emerald-50 text-emerald-700'
                  : 'cursor-pointer text-gray-400 hover:bg-gray-200/70 hover:text-gray-700'
            }`}
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        )}
      </AnchoredMenu>
    </div>
  );
};

export default LeadInlineCell;
