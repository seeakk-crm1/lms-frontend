import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  ContactRound,
  Copy,
  Download,
  Mail,
  MessageCircle,
  Phone,
  Share2,
  X,
} from 'lucide-react';
import useAuthStore from '../../store/useAuthStore';
import { hasAnyPermission } from '../../utils/permission.util';
import { LEAD_WHATSAPP_PERMISSIONS } from '../../constants/whatsappPermissions';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';
import type { LeadListItem } from '../../types/lead.types';
import { formatPhoneWithFlag } from '../../utils/phoneUtils';
import { maskPhoneForAudit } from '../../utils/whatsapp';
import { logWhatsAppClick } from '../../services/whatsappAudit.api';
import {
  buildLeadShareMessage,
  buildLeadVCard,
  buildWhatsAppTextShareUrl,
  canDeviceShareVCardFiles,
  createVCardFile,
  downloadVCardFile,
  extractShareableLeadContact,
  normalizeContactPhone,
  type LeadContactShareSelection,
} from '../../utils/leadContactShare';
import DialogFrame from './DialogFrame';

export interface ShareLeadContactModalProps {
  isOpen: boolean;
  lead: Partial<LeadListItem> | null;
  onClose: () => void;
  source?: string;
}

const ShareLeadContactModal: React.FC<ShareLeadContactModalProps> = ({
  isOpen,
  lead,
  onClose,
  source = 'All Leads',
}) => {
  const permissions = useAuthStore((s) => s.user?.permissions || []);
  const canShare = useMemo(
    () => hasAnyPermission(permissions, [...LEAD_WHATSAPP_PERMISSIONS]),
    [permissions],
  );

  const contact = useMemo(() => extractShareableLeadContact(lead), [lead]);
  const phoneInfo = useMemo(() => normalizeContactPhone(contact?.phone), [contact?.phone]);

  const [selection, setSelection] = useState<LeadContactShareSelection>({
    includeName: true,
    includePhone: true,
    includeEmail: false,
    includeCompany: false,
  });
  const [feedback, setFeedback] = useState<{ type: 'info' | 'success' | 'error'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [isNativeSharing, setIsNativeSharing] = useState(false);

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const auditOpenedLeadRef = useRef<string | null>(null);

  // Reset field selection cleanly per opened lead so contacts are never mixed across rows
  useEffect(() => {
    if (!isOpen || !contact) {
      auditOpenedLeadRef.current = null;
      return;
    }

    setSelection({
      includeName: Boolean(contact.name),
      includePhone: phoneInfo.isValid,
      includeEmail: false,
      includeCompany: false,
    });
    setFeedback(null);
    setCopied(false);
    setIsNativeSharing(false);

    if (canShare && auditOpenedLeadRef.current !== contact.id) {
      auditOpenedLeadRef.current = contact.id;
      logWhatsAppClick({
        entityType: 'Lead',
        entityId: contact.id,
        entityName: contact.name || undefined,
        phoneMasked: phoneInfo.isValid ? maskPhoneForAudit(phoneInfo.e164) : null,
        action: 'CONTACT_SHARE_OPENED',
        source,
      });
    }
  }, [isOpen, contact?.id, contact?.name, phoneInfo.isValid, phoneInfo.e164, canShare, source]);

  // Focus & Escape accessibility
  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 10);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const shareMessage = useMemo(() => {
    if (!contact) return null;
    return buildLeadShareMessage(contact, selection);
  }, [contact, selection]);

  const vcard = useMemo(() => {
    if (!contact) return null;
    return buildLeadVCard(contact, selection);
  }, [contact, selection]);

  const supportsNativeFileShare = useMemo(() => {
    if (!isOpen) return false;
    return canDeviceShareVCardFiles(vcard);
  }, [isOpen, vcard]);

  if (!isOpen || !contact || !canShare) {
    return null;
  }

  const hasShareableText = Boolean(shareMessage);
  const canGenerateVCard = Boolean(vcard);

  const recordAction = (
    action:
      | 'CONTACT_SHARE_WHATSAPP_INITIATED'
      | 'CONTACT_SHARE_VCF_SHARED'
      | 'CONTACT_SHARE_VCF_DOWNLOADED'
      | 'CONTACT_SHARE_COPIED',
  ) => {
    logWhatsAppClick({
      entityType: 'Lead',
      entityId: contact.id,
      entityName: contact.name || undefined,
      phoneMasked: phoneInfo.isValid ? maskPhoneForAudit(phoneInfo.e164) : null,
      action,
      source,
    });
  };

  const handleShareViaWhatsAppText = () => {
    if (!shareMessage) {
      setFeedback({
        type: 'error',
        text: 'Select at least one valid contact field to share.',
      });
      return;
    }

    const url = buildWhatsAppTextShareUrl(shareMessage);
    const popup = window.open(url, '_blank', 'noopener,noreferrer');
    if (!popup) {
      setFeedback({
        type: 'error',
        text: 'Unable to open WhatsApp window. Please allow popups for this site and try again.',
      });
      return;
    }

    recordAction('CONTACT_SHARE_WHATSAPP_INITIATED');
    setFeedback({
      type: 'info',
      text: 'WhatsApp opened with prefilled contact details. Choose a recipient and review before sending.',
    });
  };

  const handleNativeShareVCard = async () => {
    if (!vcard) {
      setFeedback({
        type: 'error',
        text: phoneInfo.reason || 'A valid phone number is required to create a contact card (.vcf).',
      });
      return;
    }

    const file = createVCardFile(vcard);
    if (!file || typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      handleDownloadVCard();
      return;
    }

    setIsNativeSharing(true);
    setFeedback(null);
    try {
      await navigator.share({
        title: contact.name || 'Lead Contact',
        files: [file],
      });
      recordAction('CONTACT_SHARE_VCF_SHARED');
      setFeedback({
        type: 'info',
        text: 'Share sheet opened for the contact card (.vcf).',
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setFeedback({
          type: 'info',
          text: 'Contact card sharing was cancelled.',
        });
      } else {
        setFeedback({
          type: 'error',
          text: 'Device share sheet could not be opened. You can download the .vcf card instead.',
        });
      }
    } finally {
      setIsNativeSharing(false);
    }
  };

  const handleDownloadVCard = () => {
    if (!vcard) {
      setFeedback({
        type: 'error',
        text: phoneInfo.reason || 'A valid phone number is required to generate a contact card (.vcf).',
      });
      return;
    }

    const ok = downloadVCardFile(vcard);
    if (!ok) {
      setFeedback({
        type: 'error',
        text: 'Failed to generate contact card file.',
      });
      return;
    }

    recordAction('CONTACT_SHARE_VCF_DOWNLOADED');
    setFeedback({
      type: 'success',
      text: `Downloaded ${vcard.fileName}. You can attach this file in WhatsApp Web or Desktop.`,
    });
  };

  const handleCopyDetails = async () => {
    if (!shareMessage) {
      setFeedback({
        type: 'error',
        text: 'Select at least one valid contact field to copy.',
      });
      return;
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareMessage);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareMessage;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }

      setCopied(true);
      recordAction('CONTACT_SHARE_COPIED');
      setFeedback({
        type: 'success',
        text: 'Contact details copied to clipboard.',
      });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback({
        type: 'error',
        text: 'Unable to copy to clipboard. Please check browser clipboard permissions.',
      });
    }
  };

  const modalNode = (
    <DialogFrame
      labelledBy="share-lead-contact-title"
      onDismiss={onClose}
      dismissOnEscape={false}
      isolatePointer
      className="max-w-md overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="ui-kpi-icon">
            <ContactRound className="h-5 w-5" />
          </span>
          <div>
            <h3 id="share-lead-contact-title" className="text-base font-medium text-ink leading-tight">
              Share Lead Contact
            </h3>
            <p className="text-xs text-ink-faint">
              Share permitted contact info with another recipient
            </p>
          </div>
        </div>
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Close share contact modal"
          className="ui-icon-btn h-8 w-8"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-5 space-y-4">
        {/* Contact Preview */}
        <div className="rounded-surface border border-accent/30 bg-canvas p-3.5 space-y-1.5">
          <p className="text-sm font-medium text-ink truncate">
            {contact.name || 'Unnamed Lead'}
          </p>
          <div className="flex items-center gap-2 text-xs text-gray-700">
            <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
            {phoneInfo.isValid && phoneInfo.e164 ? (
              <span className="font-semibold">{formatPhoneWithFlag(phoneInfo.e164)}</span>
            ) : (
              <span className="text-amber-700 font-medium">
                {phoneInfo.display ? `${phoneInfo.display} (invalid/incomplete)` : 'No valid phone number'}
              </span>
            )}
          </div>
          {contact.email && (
            <div className="flex items-center gap-2 text-xs text-ink-soft truncate">
              <Mail className="h-3.5 w-3.5 shrink-0 text-ink-faint" />
              <span className="truncate">{contact.email}</span>
            </div>
          )}
          {contact.companyName && (
            <div className="flex items-center gap-2 text-xs text-ink-soft truncate">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-ink-faint" />
              <span className="truncate">{contact.companyName}</span>
            </div>
          )}
        </div>

        {/* Invalid/Missing Phone Warning */}
        {!phoneInfo.isValid && (
          <div className="flex items-start gap-2 rounded-control border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-700" />
            <span>
              {phoneInfo.reason} Contact card (.vcf) sharing is disabled until a valid phone number is saved.
            </span>
          </div>
        )}

        {/* Field Selection */}
        <div>
          <p className="text-xs text-ink-faint mb-2">
            Information to share
          </p>
          <div className="grid grid-cols-2 gap-2">
            <label
              className={`flex items-center gap-2 rounded-control border px-3 py-2 text-xs font-semibold transition-colors ${
                contact.name
                  ? 'border-line bg-white text-ink cursor-pointer hover:border-emerald-300'
                  : 'border-line bg-canvas text-ink-faint cursor-not-allowed'
              }`}
            >
              <input
                type="checkbox"
                checked={Boolean(contact.name && selection.includeName)}
                disabled={!contact.name}
                onChange={(e) => setSelection((s) => ({ ...s, includeName: e.target.checked }))}
                className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-700 focus:ring-emerald-500"
              />
              <span>Contact Name</span>
            </label>

            <label
              className={`flex items-center gap-2 rounded-control border px-3 py-2 text-xs font-semibold transition-colors ${
                phoneInfo.isValid
                  ? 'border-line bg-white text-ink cursor-pointer hover:border-emerald-300'
                  : 'border-line bg-canvas text-ink-faint cursor-not-allowed'
              }`}
            >
              <input
                type="checkbox"
                checked={phoneInfo.isValid && selection.includePhone}
                disabled={!phoneInfo.isValid}
                onChange={(e) => setSelection((s) => ({ ...s, includePhone: e.target.checked }))}
                className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-700 focus:ring-emerald-500"
              />
              <span>Phone Number</span>
            </label>

            {contact.email && (
              <label className="flex items-center gap-2 ui-surface px-3 py-2 text-xs font-semibold text-ink cursor-pointer hover:border-emerald-300 transition-colors">
                <input
                  type="checkbox"
                  checked={selection.includeEmail}
                  onChange={(e) => setSelection((s) => ({ ...s, includeEmail: e.target.checked }))}
                  className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-700 focus:ring-emerald-500"
                />
                <span>Email Address</span>
              </label>
            )}

            {contact.companyName && (
              <label className="flex items-center gap-2 ui-surface px-3 py-2 text-xs font-semibold text-ink cursor-pointer hover:border-emerald-300 transition-colors">
                <input
                  type="checkbox"
                  checked={selection.includeCompany}
                  onChange={(e) => setSelection((s) => ({ ...s, includeCompany: e.target.checked }))}
                  className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-700 focus:ring-emerald-500"
                />
                <span>Company Name</span>
              </label>
            )}
          </div>
        </div>

        {/* Sharing Methods */}
        <div className="space-y-2">
          <p className="text-xs text-ink-faint">
            Sharing Method
          </p>

          <button
            type="button"
            onClick={handleShareViaWhatsAppText}
            disabled={!hasShareableText}
            className="ui-btn ui-btn-primary w-full"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Share via WhatsApp Message</span>
          </button>

          {supportsNativeFileShare ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleNativeShareVCard()}
                disabled={!canGenerateVCard || isNativeSharing}
                className="ui-btn ui-btn-secondary flex-1"
              >
                <Share2 className="h-4 w-4" />
                <span>{isNativeSharing ? 'Opening Share...' : 'Share Contact Card (.VCF)'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadVCard}
                disabled={!canGenerateVCard}
                title="Download Contact Card (.vcf)"
                aria-label="Download Contact Card (.vcf)"
                className="ui-btn ui-btn-secondary"
              >
                <Download className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleDownloadVCard}
              disabled={!canGenerateVCard}
              className="ui-btn ui-btn-secondary w-full"
            >
              <Download className="h-4 w-4" />
              <span>Download Contact Card (.vcf)</span>
            </button>
          )}

          {!supportsNativeFileShare && canGenerateVCard && (
            <p className="text-xs text-ink-faint px-1">
              Tip: Download the <span className="font-semibold text-gray-700">.vcf</span> file and attach it to any chat in WhatsApp Web or Desktop.
            </p>
          )}

          <button
            type="button"
            onClick={() => void handleCopyDetails()}
            disabled={!hasShareableText}
            className="ui-btn ui-btn-secondary w-full"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Contact Details Copied' : 'Copy Contact Details'}</span>
          </button>
        </div>

        {feedback && (
          <div
            role="status"
            className={`rounded-control border px-3 py-2 text-xs font-medium ${
              feedback.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-700'
                : feedback.type === 'success'
                  ? 'border-accent/30 bg-accent-faint text-emerald-800'
                  : 'border-line bg-canvas text-gray-700'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end border-t border-line bg-canvas px-5 py-3">
        <button
          type="button"
          onClick={onClose}
          className="ui-btn ui-btn-secondary"
        >
          Cancel
        </button>
      </div>
    </DialogFrame>
  );

  if (typeof document === 'undefined') return modalNode;
  return modalNode;
};

export default ShareLeadContactModal;
