import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { ClipboardList, Loader2, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import type { StageRule } from '../../../types/stageRule.types';
import DialogFrame from '../../../components/common/DialogFrame';

export interface StageRuleValueEntry {
  ruleId: string;
  value: string;
}

interface StageRulesTransitionModalProps {
  isOpen: boolean;
  rules: StageRule[];
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirm: (values: StageRuleValueEntry[]) => void;
}

const inputClass = 'ui-input';

const StageRulesTransitionModal: React.FC<StageRulesTransitionModalProps> = ({
  isOpen,
  rules,
  isSubmitting = false,
  onClose,
  onConfirm,
}) => {
  const [values, setValues] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (isOpen) {
      console.log('[Diagnostic] Portal Mounted');
      console.log('[Diagnostic] Popup Opened', { popup: 'StageRulesTransitionModal' });
      return () => {
        console.log('[Diagnostic] Popup Closed', { popup: 'StageRulesTransitionModal' });
        console.log('[Diagnostic] Portal Unmounted');
      };
    }
  }, [isOpen]);

  const sortedRules = useMemo(
    () => [...rules].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [rules],
  );

  useEffect(() => {
    if (!isOpen) return;
    const next: Record<string, string> = {};
    sortedRules.forEach((rule) => {
      next[rule.id] = '';
    });
    setValues(next);
    setTouched(false);
  }, [isOpen, sortedRules]);

  const setRuleValue = useCallback((ruleId: string, value: string) => {
    setValues((current) => ({ ...current, [ruleId]: value }));
  }, []);

  const handleSubmit = useCallback(() => {
    setTouched(true);

    const nextMissing = sortedRules.filter((rule) => {
      if (!rule.required) return false;
      const raw = values[rule.id];
      return raw === undefined || raw === null || String(raw).trim() === '';
    });

    if (nextMissing.length > 0) return;

    for (const rule of sortedRules) {
      const raw = values[rule.id];
      const v = typeof raw === 'string' ? raw.trim() : '';

      if (rule.inputType === 'TEXTAREA' && rule.minCharacters && rule.minCharacters > 0) {
        if (rule.required && v.length < rule.minCharacters) {
          toast.error(`Please enter at least ${rule.minCharacters} characters for “${rule.name}”. You have entered ${v.length}.`);
          return;
        }
        if (!rule.required && v.length > 0 && v.length < rule.minCharacters) {
          toast.error(`Please enter at least ${rule.minCharacters} characters for “${rule.name}”. You have entered ${v.length}.`);
          return;
        }
      }

      if (!v) continue;
      const opts = rule.options || [];
      if ((rule.inputType === 'RADIO' || rule.inputType === 'SELECT') && opts.length > 0 && !opts.includes(v)) {
        toast.error(`Choose a valid option for “${rule.name}”.`);
        return;
      }
    }

    const payload: StageRuleValueEntry[] = sortedRules.map((rule) => ({
      ruleId: rule.id,
      value: typeof values[rule.id] === 'string' ? values[rule.id].trim() : '',
    }));
    onConfirm(payload);
  }, [onConfirm, sortedRules, values]);

  useEffect(() => {
    if (isOpen) {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          e.stopImmediatePropagation();
          onClose();
        }
      };
      window.addEventListener('keydown', handleKeyDown, true);
      return () => {
        window.removeEventListener('keydown', handleKeyDown, true);
      };
    }
  }, [isOpen, onClose]);

  const modalNode = (
    <AnimatePresence>
      {isOpen ? (
        <DialogFrame
          labelledBy="stage-rules-transition-title"
          className="flex max-w-lg flex-col overflow-hidden"
        >
          <div className="flex items-start justify-between gap-3 border-b border-line p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <div className="ui-kpi-icon">
                <ClipboardList className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs text-ink-faint">Stage transition</p>
                <h2 id="stage-rules-transition-title" className="text-lg font-semibold text-ink sm:text-xl">
                  Additional information required
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="ui-icon-btn h-8 w-8"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 sm:p-6">
            <div className="space-y-4">
              {sortedRules.map((rule) => {
                const isRequired = rule.required;
                const opts = rule.options || [];
                const trimmedValueLength = (values[rule.id] ?? '').trim().length;

                return (
                  <div key={rule.id} className="space-y-2">
                    <label className="ui-label block">
                      {rule.name}
                      {isRequired ? <span className="ml-1 text-red-700">*</span> : null}
                    </label>

                    {rule.inputType === 'TEXT' ? (
                      <input
                        type="text"
                        value={values[rule.id] ?? ''}
                        onChange={(e) => setRuleValue(rule.id, e.target.value)}
                        className={inputClass}
                        placeholder="Enter text..."
                      />
                    ) : null}

                    {rule.inputType === 'TEXTAREA' ? (
                      <div className="space-y-1">
                        <textarea
                          rows={3}
                          value={values[rule.id] ?? ''}
                          onChange={(e) => setRuleValue(rule.id, e.target.value)}
                          className={`${inputClass} resize-none`}
                          placeholder="Enter details..."
                        />
                        {rule.minCharacters && rule.minCharacters > 0 ? (
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-ink-faint">
                              {trimmedValueLength} / {rule.minCharacters} minimum characters
                            </span>
                            {touched &&
                            ((isRequired && trimmedValueLength < rule.minCharacters) ||
                              (!isRequired && trimmedValueLength > 0 && trimmedValueLength < rule.minCharacters)) ? (
                              <span className="font-medium text-red-700">
                                Please enter at least {rule.minCharacters} characters.
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {rule.inputType === 'SELECT' ? (
                      <select
                        value={values[rule.id] ?? ''}
                        onChange={(e) => setRuleValue(rule.id, e.target.value)}
                        className={inputClass}
                      >
                        <option value="">-- Select option --</option>
                        {opts.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : null}

                    {rule.inputType === 'RADIO' ? (
                      <div className="flex flex-wrap gap-3 pt-1">
                        {opts.map((opt) => {
                          const checked = (values[rule.id] ?? '') === opt;
                          return (
                            <label
                              key={opt}
                              className={`flex cursor-pointer items-center gap-2 rounded-surface border px-4 py-2.5 text-xs font-medium transition-colors ${
                                checked
                                  ? 'border-emerald-500 bg-accent-faint text-emerald-900'
                                  : 'border-line bg-accent-faint text-gray-700 hover:bg-accent-faint'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`rule-${rule.id}`}
                                value={opt}
                                checked={checked}
                                onChange={() => setRuleValue(rule.id, opt)}
                                className="sr-only"
                              />
                              <span
                                className={`h-3.5 w-3.5 rounded-full border ${
                                  checked ? 'border-emerald-600 bg-brand' : 'border-gray-300 bg-white'
                                }`}
                              />
                              {opt}
                            </label>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-line p-5 sm:p-6">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="ui-btn ui-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="ui-btn ui-btn-primary"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Continue
            </button>
          </div>
        </DialogFrame>
      ) : null}
    </AnimatePresence>
  );

  return modalNode;
};

export default memo(StageRulesTransitionModal);
