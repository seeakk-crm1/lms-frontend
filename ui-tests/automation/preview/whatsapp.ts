// Made-up WhatsApp answers for the preview. Changes are kept until the page is loaded again.
//   ?consent=no   ?switch=off   ?thanks=on   ?templates=none|missing
const query = new URLSearchParams(window.location.search);
const at = '2027-01-02T05:00:00.000Z';
const template = (name: string, extra = {}) => ({
  name, language: 'en', category: 'UTILITY', status: 'APPROVED', header: null, body: 'Hello', footer: null, buttons: [], variables: [], selectable: true, reason: null, ...extra,
});
const TEMPLATES = [
  template('brochure', { category: 'MARKETING', body: 'Here is our brochure.', selectable: false, reason: 'Templates with a picture, video, file or location at the top are not supported yet.' }),
  template('festival_offer', { category: 'MARKETING', status: 'PENDING', body: 'Hello {{1}}, see our offers.', variables: ['1'], selectable: false, reason: "Waiting for Meta's approval." }),
  template('old_promo', { category: 'MARKETING', status: 'REJECTED', selectable: false, reason: 'Rejected by Meta. (promotional)' }),
  template('payment_reminder', {
    header: 'Payment', body: 'Hello {{1}}, thank you for choosing {{2}}. Your balance is {{3}}.', footer: 'Reply STOP to stop these messages', buttons: ['Call us'], variables: ['1', '2', '3'],
  }),
  template('visit_thanks', { body: 'Thank you for visiting us!' }),
];
const settings = {
  enabled: query.get('switch') !== 'off', switchedOffOnServer: false,
  consent: query.get('consent') === 'no' ? null : ({ at, by: 'Preview User' } as { at: string; by: string } | null),
  dailyCap: 200, sentToday: 12, builtInKeywords: ['STOP', 'UNSUBSCRIBE'], optOutKeywords: ['NO MORE'],
};
let syncedAt = at;
const optedOut: Record<string, boolean> = { chat: false, lead: false };
/** Every change, for the tests */
export const whatsAppChanges: any[] = [];
export const hasConsent = () => Boolean(settings.consent);

const templates = () => ({ connected: true, syncedAt, items: query.get('templates') === 'none' ? [] : query.get('templates') === 'missing' ? TEMPLATES.slice(0, 3) : TEMPLATES });
const chat = () => ({
  id: 'c1', customerName: 'Anjali Nair', username: null, customerPhone: '+919000000001', lastMessageAt: at, lastMessage: { type: 'template', text: 'Hello Anjali Nair' },
  lead: { id: 'l1', name: 'Anjali Nair', stage: 'Closed', assignedTo: 'Asha' }, isFromAd: false, unreadCount: 0, clearedAt: null, assignedTo: null, assignedAt: null, optedOut: optedOut.chat,
});
const message = {
  id: 'm1', conversationId: 'c1', type: 'template', text: 'Payment\n\nHello Anjali Nair, thank you for choosing Sample Company. Your balance is ₹1,00,000.\n\nReply STOP to stop these messages',
  fileName: null, mimeType: null, hasMedia: false, direction: 'OUTBOUND', status: 'DELIVERED', statusAt: at, deliveryErrorCode: null, sentAt: at, referral: null, media: null, canRetry: false,
};

export const answerWhatsApp = (path: string, method: string, body: any): unknown => {
  const route = path.replace('/integrations/whatsapp', '');
  if (method !== 'get') whatsAppChanges.push({ route, body });
  if (route === '/message-templates/refresh') syncedAt = new Date().toISOString();
  if (route.startsWith('/message-templates')) return templates();
  if (route === '/workflow-messages') {
    const { consent, ...changes } = body ?? {};
    Object.assign(settings, changes);
    if (consent !== undefined) settings.consent = consent ? { at: new Date().toISOString(), by: 'Preview User' } : null;
    return { ...settings };
  }
  if (route.endsWith('/opt-out')) {
    const kind = route.startsWith('/leads') ? 'lead' : 'chat';
    if (body) optedOut[kind] = body.optedOut;
    return kind === 'chat' ? chat() : { available: true, optedOut: optedOut.lead, source: optedOut.lead ? 'MANUAL' : null, since: null };
  }
  if (route === '/connection') {
    return {
      webhookUrl: null, serverReady: true,
      connection: { connectionMethod: 'MOCK', status: 'CONNECTED', coexistence: false, businessAccountId: '100000000000001', phoneNumberId: '100000000000002', displayPhoneNumber: '+1 555 0100', verifiedName: 'Sample Company', webhookSubscribed: true, connectedAt: at },
    };
  }
  if (route === '/automation') return { welcomeOnFirstMessage: false, welcomeOnLeadCreated: false, thankYouOnLeadClosed: query.get('thanks') === 'on', thankYouTemplateId: null, hasActiveWelcomeTemplate: true, thankYouTemplates: [] };
  if (route === '/assignment') return { autoAssignMode: 'OFF', autoAssignUserIds: [], introOnAssign: false, introTemplate: null, defaultIntroTemplate: 'Hello!', introMetaTemplateName: null, introMetaTemplateLanguage: null, users: [] };
  if (route === '/conversations') return { items: [chat()], pagination: { page: 1, limit: 30, total: 1 } };
  if (route === '/conversations/c1') return chat();
  if (route === '/conversations/c1/messages') return { items: [message], hasMore: false };
  if (route === '/conversations/c1/read') return 0;
  return [];
};
