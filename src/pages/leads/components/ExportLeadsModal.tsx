import React, { useState, useEffect, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Search, X, CheckSquare, Square, Download, FileSpreadsheet } from 'lucide-react';
import { useLeadStore } from '../../../store/leadStore';
import DialogFrame from '../../../components/common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../../constants/overlayZIndex';

interface ExportLeadsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExport: (selectedFields: string[]) => void;
  onImportToSheets?: (selectedFields: string[]) => void;
  isExporting: boolean;
  isImportingToSheets?: boolean;
  exportFormatLabel?: string;
}

interface FieldDefinition {
  id: string;
  label: string;
  mandatory?: boolean;
}

interface FieldGroup {
  name: string;
  fields: FieldDefinition[];
}

const STATIC_FIELD_GROUPS: FieldGroup[] = [
  {
    name: 'Basic Information',
    fields: [
      { id: 'sl_no', label: 'SL No.' },
      { id: 'name', label: 'Lead Name', mandatory: true },
      { id: 'companyName', label: 'Company Name' },
      { id: 'address', label: 'Address' },
    ],
  },
  {
    name: 'Contact Information',
    fields: [
      { id: 'phone', label: 'Mobile Number' },
      { id: 'email', label: 'Email' },
    ],
  },
  {
    name: 'Pipeline & Assignment',
    fields: [
      { id: 'stage', label: 'Current Lead Stage' },
      { id: 'lifecycle', label: 'Lead Lifecycle' },
      { id: 'source', label: 'Lead Source' },
      { id: 'assignedUser', label: 'Assigned User' },
      { id: 'reportingOffice', label: 'Reporting Office' },
    ],
  },
  {
    name: 'Revenue',
    fields: [
      { id: 'expectedRevenue', label: 'Expected Revenue Contribution' },
      { id: 'totalAmount', label: 'Total Amount' },
      { id: 'advanceAmount', label: 'Approved Advance Amount' },
      { id: 'balanceAmount', label: 'Balance Amount' },
      { id: 'products', label: 'Products' },
    ],
  },
  {
    name: 'Follow-up',
    fields: [
      { id: 'remarks', label: 'Remarks' },
      { id: 'nextFollowUpAt', label: 'Next Follow Up At' },
    ],
  },
  {
    name: 'Dates & Meta',
    fields: [
      { id: 'createdBy', label: 'Created By' },
      { id: 'createdAt', label: 'Created Date' },
      { id: 'updatedAt', label: 'Updated Date' },
      { id: 'isClosed', label: 'Is Closed' },
      { id: 'isLOB', label: 'Is LOB' },
      { id: 'archivedAt', label: 'Archived At' },
    ],
  },
];

const LOCAL_STORAGE_KEY = 'seeakk_export_selected_fields';

export const ExportLeadsModal: React.FC<ExportLeadsModalProps> = ({
  isOpen,
  onClose,
  onExport,
  onImportToSheets,
  isExporting,
  isImportingToSheets = false,
  exportFormatLabel = '',
}) => {
  const dynamicFields = useLeadStore((state: any) => state.dynamicFields);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFields, setSelectedFields] = useState<Set<string>>(new Set());
  const [fieldOrder, setFieldOrder] = useState<Record<string, number>>({});
  const [validationError, setValidationError] = useState<string | null>(null);

  const fieldGroups = useMemo(() => {
    const groups = [...STATIC_FIELD_GROUPS];
    if (dynamicFields && dynamicFields.length > 0) {
      groups.push({
        name: 'Advanced Fields',
        fields: dynamicFields.map((df: any) => ({
          id: df.id,
          label: df.name,
        })),
      });
    }
    return groups;
  }, [dynamicFields]);

  const allFieldIds = useMemo(() => {
    return fieldGroups.flatMap((g) => g.fields.map((f) => f.id));
  }, [fieldGroups]);

  useEffect(() => {
    if (isOpen) {
      setValidationError(null);
      try {
        const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const initialSet = new Set<string>(parsed);
            const initialOrder: Record<string, number> = {};

            fieldGroups.forEach((group) => {
              group.fields.forEach((field) => {
                if (field.mandatory && !initialSet.has(field.id)) {
                  initialSet.add(field.id);
                  parsed.push(field.id);
                }
              });
            });

            let counter = 1;
            parsed.forEach((id: string) => {
              if (initialSet.has(id)) {
                initialOrder[id] = counter++;
              }
            });

            setSelectedFields(initialSet);
            setFieldOrder(initialOrder);
            return;
          }
        }
      } catch (e) {
        // ignore
      }

      const initialSet = new Set(allFieldIds);
      const initialOrder: Record<string, number> = {};
      allFieldIds.forEach((id, index) => {
        initialOrder[id] = index + 1;
      });
      setSelectedFields(initialSet);
      setFieldOrder(initialOrder);
    }
  }, [isOpen, allFieldIds, fieldGroups]);

  const handleToggle = (id: string, mandatory?: boolean) => {
    if (mandatory) return;
    const next = new Set(selectedFields);
    const nextOrder = { ...fieldOrder };

    if (next.has(id)) {
      next.delete(id);
      delete nextOrder[id];
    } else {
      next.add(id);
      const currentOrders = Object.values(nextOrder).filter(val => typeof val === 'number' && !isNaN(val));
      const maxOrder = currentOrders.length > 0 ? Math.max(...currentOrders) : 0;
      nextOrder[id] = maxOrder + 1;
    }
    setSelectedFields(next);
    setFieldOrder(nextOrder);
    setValidationError(null);
  };

  const handleOrderChange = (id: string, value: string) => {
    const nextOrder = { ...fieldOrder };
    const num = parseInt(value, 10);
    if (isNaN(num)) {
      delete nextOrder[id];
    } else {
      nextOrder[id] = num;
    }
    setFieldOrder(nextOrder);
    setValidationError(null);
  };

  const handleSelectAll = () => {
    const nextSet = new Set(allFieldIds);
    const nextOrder: Record<string, number> = {};
    allFieldIds.forEach((id, index) => {
      nextOrder[id] = index + 1;
    });
    setSelectedFields(nextSet);
    setFieldOrder(nextOrder);
    setValidationError(null);
  };

  const handleClearAll = () => {
    const nextSet = new Set<string>();
    const nextOrder: Record<string, number> = {};
    let counter = 1;
    fieldGroups.forEach((group) => {
      group.fields.forEach((field) => {
        if (field.mandatory) {
          nextSet.add(field.id);
          nextOrder[field.id] = counter++;
        }
      });
    });
    setSelectedFields(nextSet);
    setFieldOrder(nextOrder);
    setValidationError(null);
  };

  const getOrderedSelection = () => {
    if (selectedFields.size === 0) return;

    const usedOrders = new Set<number>();
    for (const id of Array.from(selectedFields)) {
      const order = fieldOrder[id];
      if (order === undefined || isNaN(order) || order <= 0) {
        setValidationError('Every selected field must have a valid positive order number.');
        return;
      }
      if (usedOrders.has(order)) {
        setValidationError('Duplicate order numbers are not allowed.');
        return;
      }
      usedOrders.add(order);
    }

    setValidationError(null);

    const orderedSelection = Array.from(selectedFields).sort((a, b) => {
      return (fieldOrder[a] || 0) - (fieldOrder[b] || 0);
    });

    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(orderedSelection));
    return orderedSelection;
  };

  const handleExportClick = () => {
    const orderedSelection = getOrderedSelection();
    if (!orderedSelection) return;
    onExport(orderedSelection);
  };

  const handleImportToSheetsClick = () => {
    const orderedSelection = getOrderedSelection();
    if (!orderedSelection || !onImportToSheets) return;
    onImportToSheets(orderedSelection);
  };

  const filteredGroups = useMemo(() => {
    if (!searchTerm.trim()) return fieldGroups;
    const lowerSearch = searchTerm.toLowerCase();
    return fieldGroups
      .map((group) => ({
        ...group,
        fields: group.fields.filter((f) => f.label.toLowerCase().includes(lowerSearch)),
      }))
      .filter((group) => group.fields.length > 0);
  }, [fieldGroups, searchTerm]);

  useEffect(() => {
    if (isOpen) {
      console.log('[Diagnostic] Portal Mounted');
      console.log('[Diagnostic] Popup Opened', { popup: 'ExportLeadsModal' });
      return () => {
        console.log('[Diagnostic] Popup Closed', { popup: 'ExportLeadsModal' });
        console.log('[Diagnostic] Portal Unmounted');
      };
    }
  }, [isOpen]);

  const modalNode = (
    <AnimatePresence>
      {isOpen && (
        <DialogFrame
          labelledBy="export-leads-modal-title"
          zIndex={OVERLAY_Z_INDEX.SETUP_MODAL}
          onDismiss={onClose}
          className="max-w-2xl overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-line px-6 py-5 shrink-0 bg-white">
            <div>
              <h3 id="export-leads-modal-title" className="text-base font-semibold text-ink">Export Leads</h3>
              <p className="mt-1 text-sm text-ink-faint">Select the fields you want to include in the exported file.</p>
            </div>
            <button aria-label="Close"
              onClick={onClose}
              className="ui-icon-btn h-8 w-8"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-line bg-canvas px-6 py-3 shrink-0">
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
              <input
                type="text"
                placeholder="Search fields..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="ui-input pl-9 pr-4"
              />
            </div>
            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              <button
                onClick={handleSelectAll}
                className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-800 transition-colors"
              >
                <CheckSquare className="h-4 w-4" /> Select All
              </button>
              <div className="h-4 w-px bg-gray-300"></div>
              <button
                onClick={handleClearAll}
                className="flex items-center gap-1.5 text-sm text-ink-faint hover:text-gray-700 transition-colors"
              >
                <Square className="h-4 w-4" /> Clear All
              </button>
            </div>
          </div>

          {/* Field List */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6 bg-canvas">
            {filteredGroups.length === 0 ? (
              <div className="py-12 text-center text-ink-faint">
                <p>No fields found matching "{searchTerm}"</p>
              </div>
            ) : (
              filteredGroups.map((group) => (
                <div key={group.name} className="space-y-3">
                  <h4 className="text-xs text-ink-faint">{group.name}</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {group.fields.map((field) => {
                      const isSelected = selectedFields.has(field.id);
                      return (
                        <label
                          key={field.id}
                          className={`group relative flex cursor-pointer items-start gap-3 rounded-control border p-3 transition-colors ${
                            isSelected
                              ? 'border-accent/50 bg-accent-faint'
                              : 'border-line bg-white hover:border-gray-300'
                          } ${field.mandatory ? 'opacity-70 !cursor-not-allowed' : ''}`}
                        >
                          <div className="flex h-5 items-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={field.mandatory}
                              onChange={() => handleToggle(field.id, field.mandatory)}
                              className={`h-4 w-4 rounded text-emerald-700 focus:ring-emerald-500/20 ${
                                field.mandatory ? 'cursor-not-allowed' : 'cursor-pointer'
                              } transition-transform group-active:scale-90`}
                            />
                          </div>
                          <div className="flex flex-col flex-1">
                            <span className={`text-sm font-semibold ${isSelected ? 'text-ink' : 'text-gray-700'}`}>
                              {field.label}
                            </span>
                            {field.mandatory && (
                              <span className="text-xs font-medium text-red-700 mt-0.5">Required</span>
                            )}
                          </div>
                          <div className="flex items-center ml-auto pl-2">
                            <input
                              type="number"
                              min="1"
                              disabled={!isSelected}
                              value={fieldOrder[field.id] || ''}
                              onChange={(e) => handleOrderChange(field.id, e.target.value)}
                              onClick={(e) => e.stopPropagation()}
                              placeholder="-"
                              className="ui-input w-12 sm:w-14"
                            />
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-line bg-white px-6 py-4 shrink-0 flex flex-col gap-3">
            {validationError && (
              <div className="rounded-control bg-red-50 p-3 text-sm text-red-700 border border-red-100 text-center font-medium">
                {validationError}
              </div>
            )}
            <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
              <p className="text-sm text-ink-faint">
                {selectedFields.size} {selectedFields.size === 1 ? 'field' : 'fields'} selected
              </p>
              <div className="flex w-full sm:w-auto items-center gap-3">
                <button
                  onClick={onClose}
                className="ui-btn ui-btn-secondary w-full sm:w-auto"
              >
                Cancel
              </button>
              {onImportToSheets && (
                <button
                  onClick={handleImportToSheetsClick}
                  disabled={selectedFields.size === 0 || isExporting || isImportingToSheets}
                  className="ui-btn ui-btn-secondary w-full sm:w-auto"
                >
                  {isImportingToSheets ? (
                    <span className="flex items-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-300 border-t-emerald-700" />
                      Importing...
                    </span>
                  ) : (
                    <>
                      <FileSpreadsheet className="h-4 w-4" />
                      Import to Sheets
                    </>
                  )}
                </button>
              )}
              <button
                onClick={handleExportClick}
                disabled={selectedFields.size === 0 || isExporting || isImportingToSheets}
                className="ui-btn ui-btn-primary w-full sm:w-auto"
              >
                {isExporting ? (
                  <span className="flex items-center gap-2">
                    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Exporting...
                  </span>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    Export {exportFormatLabel}
                  </>
                )}
              </button>
            </div>
          </div>
          </div>
        </DialogFrame>
      )}
    </AnimatePresence>
  );

  return modalNode;
};
