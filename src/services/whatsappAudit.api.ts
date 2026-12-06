import api from './api';

export type WhatsAppAuditEntityType = 'Lead' | 'User' | 'FollowUp';

export type WhatsAppAuditAction =
  | 'WHATSAPP_CHAT_OPENED'
  | 'CONTACT_SHARE_OPENED'
  | 'CONTACT_SHARE_WHATSAPP_INITIATED'
  | 'CONTACT_SHARE_VCF_SHARED'
  | 'CONTACT_SHARE_VCF_DOWNLOADED'
  | 'CONTACT_SHARE_COPIED';

export type LogWhatsAppClickPayload = {
  entityType: WhatsAppAuditEntityType;
  entityId: string;
  entityName?: string;
  phoneMasked?: string | null;
  action?: WhatsAppAuditAction;
  source?: string;
};

/** Fire-and-forget; never blocks UI. */
export const logWhatsAppClick = (payload: LogWhatsAppClickPayload): void => {
  void api
    .post('/audit/whatsapp-click', payload)
    .catch(() => {
      /* optional audit — ignore network failures */
    });
};
