import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { requestAdvancePayment } from '../../../services/leads.api';
import DialogFrame from '../../../components/common/DialogFrame';

interface AdvancePaymentModalProps {
  isOpen: boolean;
  leadId?: string;
  onClose: () => void;
  onSuccess: (newAdvance: any) => void;
  mode: 'create' | 'edit';
  currentUser?: { name?: string; displayName?: string } | null;
}

const inputClassName = 'ui-input';

const AdvancePaymentModal: React.FC<AdvancePaymentModalProps> = ({
  isOpen,
  leadId,
  onClose,
  onSuccess,
  mode,
  currentUser,
}) => {
  const [advanceAmount, setAdvanceAmount] = useState('');
  const [advancePaymentDate, setAdvancePaymentDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [advanceRemarks, setAdvanceRemarks] = useState('');
  const [advanceProofUrl, setAdvanceProofUrl] = useState('');
  const [isSubmittingAdvance, setIsSubmittingAdvance] = useState(false);

  useEffect(() => {
    if (isOpen) {
      console.log('[Diagnostic] Portal Mounted');
      console.log('[Diagnostic] Popup Opened', { popup: 'AdvancePaymentModal' });

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          e.stopImmediatePropagation();
          onClose();
        }
      };

      window.addEventListener('keydown', handleKeyDown, true);

      return () => {
        console.log('[Diagnostic] Popup Closed', { popup: 'AdvancePaymentModal' });
        console.log('[Diagnostic] Portal Unmounted');
        window.removeEventListener('keydown', handleKeyDown, true);
      };
    }
  }, [isOpen, onClose]);

  const handleProofChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 1024 * 1024) {
        toast.error('File size must be less than 1MB');
        e.target.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setAdvanceProofUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveAdvancePayment = async () => {
    console.log('[Diagnostic] Submit Request clicked');
    if (!advanceAmount || Number(advanceAmount) <= 0) {
      toast.error('Advance amount must be greater than zero.');
      return;
    }
    if (!advancePaymentDate) {
      toast.error('Payment date is required.');
      return;
    }

    if (mode === 'create') {
      const newAdv = {
        amount: Number(advanceAmount),
        paymentDate: new Date(advancePaymentDate).toISOString(),
        remarks: advanceRemarks.trim(),
        proofUrl: advanceProofUrl || null,
        status: 'PENDING',
        requestedBy: { name: currentUser?.displayName || currentUser?.name || 'You' },
        createdAt: new Date().toISOString(),
      };
      console.log('[Diagnostic] Request submitted');
      toast.success('Advance payment added locally.');
      console.log('[Diagnostic] Success notification displayed');
      onSuccess(newAdv);
      onClose();
      return;
    }

    if (!leadId) return;
    setIsSubmittingAdvance(true);
    try {
      await requestAdvancePayment(leadId, {
        amount: Number(advanceAmount),
        paymentDate: new Date(advancePaymentDate).toISOString(),
        remarks: advanceRemarks.trim(),
        proofUrl: advanceProofUrl || undefined,
      });
      console.log('[Diagnostic] Request submitted');
      toast.success('Advance payment approval requested successfully.');
      console.log('[Diagnostic] Success notification displayed');
      onSuccess({});
      onClose();
    } catch (error: any) {
      console.error(error);
      toast.error(error?.response?.data?.message || 'Failed to request advance payment.');
    } finally {
      setIsSubmittingAdvance(false);
    }
  };

  if (!isOpen) return null;

  const content = (
    <DialogFrame
      labelledBy="advance-payment-modal-title"
      onDismiss={onClose}
      dismissOnEscape={false}
      className="max-w-md p-6"
    >
      <h3 id="advance-payment-modal-title" className="text-lg font-semibold text-ink mb-4">Request Advance Payment</h3>
      <div className="space-y-4">
        <div>
          <label className="ui-label mb-2 block">Amount <span className="text-red-700">*</span></label>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={advanceAmount}
            onChange={(e) => setAdvanceAmount(e.target.value)}
            className={inputClassName}
            placeholder="0.00"
          />
        </div>
        <div>
          <label className="ui-label mb-2 block">Payment Date <span className="text-red-700">*</span></label>
          <input
            type="date"
            value={advancePaymentDate}
            onChange={(e) => setAdvancePaymentDate(e.target.value)}
            className={inputClassName}
          />
        </div>
        <div>
          <label className="ui-label mb-2 block">Remarks</label>
          <textarea
            value={advanceRemarks}
            onChange={(e) => setAdvanceRemarks(e.target.value)}
            className={`${inputClassName} resize-none`}
            rows={2}
            placeholder="e.g. Check clearance details or cash reference"
          />
        </div>
        <div>
          <label className="ui-label mb-2 block">Upload Receipt Proof (Max 1MB)</label>
          <input
            type="file"
            accept="image/png, image/jpeg, image/jpg, image/webp"
            onChange={handleProofChange}
            className="w-full text-xs text-ink-faint file:mr-4 file:rounded-control file:border-0 file:bg-emerald-50 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-emerald-700 file:transition-colors hover:file:bg-emerald-100"
          />
          {advanceProofUrl && (
            <div className="mt-2 relative inline-block">
              <img src={advanceProofUrl} alt="Preview" className="h-20 w-20 rounded-control object-cover border border-line" />
              <button aria-label="Remove proof"
                type="button"
                onClick={() => setAdvanceProofUrl('')}
                className="ui-icon-btn h-8 w-8 absolute"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="ui-btn ui-btn-secondary"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={isSubmittingAdvance || !advanceAmount || Number(advanceAmount) <= 0}
          onClick={handleSaveAdvancePayment}
          className="ui-btn ui-btn-primary"
        >
          {isSubmittingAdvance ? 'Submitting…' : 'Submit Request'}
        </button>
      </div>
    </DialogFrame>
  );

  return content;
};

export default AdvancePaymentModal;
