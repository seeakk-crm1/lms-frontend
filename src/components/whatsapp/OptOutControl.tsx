import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import DialogFrame from '../common/DialogFrame';
import { getWhatsAppErrorText } from '../../services/whatsappChat.api';

/** Shows whether a customer gets automatic WhatsApp messages, and lets staff change it. Allowing again asks first. */
const OptOutControl: React.FC<{ optedOut: boolean; canChange: boolean; save: (optedOut: boolean) => Promise<unknown>; onSaved: () => void; className?: string }> = ({ optedOut, canChange, save, onSaved, className = '' }) => {
  const [confirming, setConfirming] = useState(false);
  const change = useMutation({
    mutationFn: save,
    onSuccess: (_result, next) => {
      setConfirming(false);
      onSaved();
      toast.success(next ? 'This customer gets no more automatic messages.' : 'This customer can get automatic messages again.');
    },
    onError: (error) => toast.error(getWhatsAppErrorText(error)),
  });
  if (!optedOut && !canChange) return null;
  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 text-sm ${className}`} data-testid="whatsapp-opt-out">
      <span className={optedOut ? 'text-amber-900' : 'text-ink-soft'}>
        {optedOut ? 'No automatic messages: the customer does not want them. You can still reply.' : 'Automatic messages are allowed.'}
      </span>
      {canChange && (
        <button type="button" className="ui-btn ui-btn-secondary" disabled={change.isPending} onClick={() => (optedOut ? setConfirming(true) : change.mutate(true))}>
          {optedOut ? 'Allow again' : 'Stop automatic messages'}
        </button>
      )}
      {confirming && (
        <DialogFrame labelledBy="opt-out-title" className="max-w-md" onDismiss={change.isPending ? undefined : () => setConfirming(false)}>
          <div className="space-y-2 p-6">
            <h2 id="opt-out-title" className="ui-section-title">Allow automatic messages again?</h2>
            <p className="text-sm text-ink-soft">Do this only if the customer told you that they want them. Messages to people who said no can get your WhatsApp number blocked.</p>
          </div>
          <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
            <button type="button" className="ui-btn ui-btn-secondary" disabled={change.isPending} onClick={() => setConfirming(false)}>Cancel</button>
            <button type="button" className="ui-btn ui-btn-primary" disabled={change.isPending} onClick={() => change.mutate(false)}>Allow again</button>
          </div>
        </DialogFrame>
      )}
    </div>
  );
};

export default OptOutControl;
