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
  /** Text shown on the control itself, for use without a value in front of it. */
  triggerText?: string;
  children?: React.ReactNode;
}

/** A table cell value followed by a small ▾ that changes it. */
const LeadInlineCell: React.FC<LeadInlineCellProps> = ({ fieldLabel, leadName, edit, triggerText, children }) => {
  const { isSaving, ...menu } = edit;

  return (
    <div className="flex items-center gap-1" aria-busy={isSaving}>
      {children && <div className="min-w-0">{children}</div>}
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
            className={`inline-flex shrink-0 items-center justify-center transition-colors ${
              triggerText
                ? 'h-7 gap-0.5 rounded-control border border-gray-300 bg-white pr-1 pl-2 text-xs font-medium text-gray-700 hover:border-gray-400 hover:bg-gray-50 hover:text-ink'
                : 'h-6 w-6 rounded-control'
            } focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              isSaving
                ? 'cursor-wait text-ink-soft'
                : triggerText
                  ? 'cursor-pointer'
                  : isOpen
                    ? 'cursor-pointer bg-gray-200/70 text-ink'
                    : 'cursor-pointer text-ink-faint hover:bg-gray-200/70 hover:text-ink'
            }`}
          >
            {triggerText}
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </AnchoredMenu>
    </div>
  );
};

export default LeadInlineCell;
