import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, isToday, isYesterday } from 'date-fns';
import { ArrowLeft, Eraser, ExternalLink, Megaphone, RefreshCw, Search, UserCheck, UserRound } from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate, useSearchParams } from 'react-router-dom';
import WhatsAppIcon from '../../components/common/WhatsAppIcon';
import OptOutControl from '../../components/whatsapp/OptOutControl';
import { setChatOptOut } from '../../services/whatsappAutomation.api';
import DashboardLayout from '../../components/dashboard/DashboardLayout';
import DialogFrame from '../../components/common/DialogFrame';
import useAuthStore from '../../store/useAuthStore';
import { hasPermission } from '../../utils/permissions';
import {
  assignWhatsAppChat,
  getWhatsAppAssignees,
  WHATSAPP_ASSIGNEES_KEY,
  clearWhatsAppChat,
  getWhatsAppChat,
  getWhatsAppChats,
  getWhatsAppErrorText,
  getWhatsAppMessages,
  markWhatsAppConversationRead,
  matchWhatsAppChat,
  retryWhatsAppMessage,
  sendWhatsAppMessage,
  WHATSAPP_CHATS_KEY,
  WHATSAPP_RETENTION_DAYS,
} from '../../services/whatsappChat.api';
import WhatsAppComposer from './components/WhatsAppComposer';
import { MessageMedia } from './components/WhatsAppMedia';
import type { WhatsAppAd, WhatsAppChat, WhatsAppChatFilter, WhatsAppChatMessage, WhatsAppChatScope, WhatsAppLeadCandidate } from '../../services/whatsappChat.api';

const FILTERS: Array<{ key: WhatsAppChatFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'matched', label: 'Leads' },
  { key: 'unmatched', label: 'Unmatched' },
  { key: 'ads', label: 'From ads' },
];

const SCOPES: Array<{ key: WhatsAppChatScope; label: string }> = [
  { key: 'all', label: 'All chats' },
  { key: 'mine', label: 'Mine' },
  { key: 'unassigned', label: 'Unassigned' },
];

const TYPE_LABELS: Record<string, string> = {
  image: 'Photo',
  video: 'Video',
  audio: 'Audio',
  document: 'Document',
  sticker: 'Sticker',
  location: 'Location',
  contacts: 'Contact card',
  order: 'Order',
  reaction: 'Reaction',
  system: 'WhatsApp notice',
  template: 'WhatsApp template',
};
const PLAIN_TYPES = ['text', 'button', 'interactive'];

const getTypeLabel = (type: string) => TYPE_LABELS[type] ?? 'Message type not supported';
const getPreview = (message: WhatsAppChat['lastMessage']) => {
  if (!message) return 'No messages in SEEAKK';
  if (message.type === 'audio') return message.text ? `Audio: ${message.text}` : 'Voice or audio message';
  if (PLAIN_TYPES.includes(message.type)) return message.text ?? getTypeLabel(message.type);
  return [getTypeLabel(message.type), message.text].filter(Boolean).join(': ');
};

const getContact = (chat: WhatsAppChat) => chat.customerPhone ?? (chat.username ? `@${chat.username}` : 'Number hidden');
const getTitle = (chat: WhatsAppChat) => chat.lead?.name ?? chat.customerName ?? getContact(chat);

const formatDay = (date: Date) => {
  if (isToday(date)) return 'Today';
  return isYesterday(date) ? 'Yesterday' : format(date, 'd MMM yyyy');
};
const formatListTime = (value: string) => {
  const date = new Date(value);
  return isToday(date) ? format(date, 'p') : formatDay(date);
};

const ErrorNote: React.FC<{ error: unknown; onRetry: () => void }> = ({ error, onRetry }) => (
  <div role="alert" className="m-4 space-y-3 rounded-control border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
    <p>{getWhatsAppErrorText(error)}</p>
    <button type="button" className="ui-btn ui-btn-secondary" onClick={onRetry}>
      Try again
    </button>
  </div>
);

const UnreadBadge: React.FC<{ count: number }> = ({ count }) =>
  count > 0 ? (
    <span
      data-testid="whatsapp-unread"
      aria-label={`${count} unread message${count === 1 ? '' : 's'}`}
      className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-xs font-semibold text-white tabular-nums"
    >
      {count > 99 ? '99+' : count}
    </span>
  ) : null;

const ChatListItem: React.FC<{ chat: WhatsAppChat; isActive: boolean; onOpen: () => void }> = ({ chat, isActive, onOpen }) => (
  <li data-chat-id={chat.id}>
    <button
      type="button"
      onClick={onOpen}
      aria-current={isActive ? 'true' : undefined}
      className={`flex w-full cursor-pointer items-start gap-3 border-b border-line px-4 py-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500 ${
        isActive ? 'bg-accent-soft' : 'hover:bg-accent-faint'
      }`}
    >
      <span className="ui-avatar h-10 w-10 text-sm" aria-hidden="true">
        {getTitle(chat).replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '?'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={`truncate text-sm text-ink ${chat.unreadCount ? 'font-semibold' : 'font-medium'}`}>{getTitle(chat)}</span>
          <span className={`shrink-0 text-xs ${chat.unreadCount ? 'font-medium text-emerald-700' : 'text-ink-faint'}`}>{formatListTime(chat.lastMessageAt)}</span>
        </span>
        <span className="flex items-center justify-between gap-2">
          <span className={`block min-w-0 truncate text-sm ${chat.unreadCount ? 'text-ink' : 'text-ink-soft'}`}>{getPreview(chat.lastMessage)}</span>
          <UnreadBadge count={chat.unreadCount ?? 0} />
        </span>
        <span className="mt-1 flex flex-wrap gap-1.5">
          {!chat.lead && <span className="ui-chip border-amber-200 bg-amber-50 text-amber-900">Unmatched</span>}
          {chat.assignedTo ? (
            <span className="ui-chip" data-testid="whatsapp-chat-assignee">
              <UserCheck size={12} aria-hidden="true" />
              {chat.assignedTo.name ?? 'Salesperson'}
            </span>
          ) : (
            <span className="ui-chip text-ink-faint" data-testid="whatsapp-chat-assignee">Unassigned</span>
          )}
          {chat.isFromAd && (
            <span className="ui-chip">
              <Megaphone size={12} aria-hidden="true" />
              Ad
            </span>
          )}
        </span>
      </span>
    </button>
  </li>
);

const AdCard: React.FC<{ ad: WhatsAppAd }> = ({ ad }) => (
  <div className="ui-tile mb-2 space-y-1 text-sm">
    <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-800">
      <Megaphone size={14} aria-hidden="true" />
      {ad.sourceType === 'post' ? 'Came from a post' : 'Came from an ad'}
    </p>
    {ad.headline && <p className="font-medium break-words text-ink">{ad.headline}</p>}
    {ad.body && <p className="break-words whitespace-pre-wrap text-ink-soft">{ad.body}</p>}
    {ad.sourceId && <p className="text-xs break-all text-ink-faint">Ad ID {ad.sourceId}</p>}
    {ad.sourceUrl && /^https?:\/\//i.test(ad.sourceUrl) && (
      <a
        href={ad.sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 underline"
      >
        Open the ad
        <ExternalLink size={12} aria-hidden="true" />
      </a>
    )}
  </div>
);

const statusText = (message: WhatsAppChatMessage) => {
  switch (message.status) {
    case 'PENDING':
    case 'SENDING':
      return 'Sending…';
    case 'FAILED':
      return 'Failed to send';
    case 'MOCKED':
      return 'Mock only · not sent';
    case 'READ':
      return 'Read';
    case 'DELIVERED':
      return 'Delivered';
    default:
      return 'Sent';
  }
};

const MessageBubble: React.FC<{ message: WhatsAppChatMessage; onRetry?: () => void; retrying?: boolean }> = ({ message, onRetry, retrying = false }) => (
  <div
    data-message-id={message.id}
    className={`max-w-[85%] rounded-2xl border px-3.5 py-2.5 shadow-sm sm:max-w-[70%] ${message.direction === 'OUTBOUND' ? 'rounded-tr-md border-emerald-200 bg-emerald-50' : 'rounded-tl-md border-line bg-white'}`}
  >
    {message.referral && <AdCard ad={message.referral} />}
    {!PLAIN_TYPES.includes(message.type) && !message.hasMedia && (
      <p className="text-sm text-ink-soft italic">
        {getTypeLabel(message.type)}
        {message.fileName ? `: ${message.fileName}` : ''}
      </p>
    )}
    {message.hasMedia && <MessageMedia message={message} />}
    {message.text && <p className="text-sm break-words whitespace-pre-wrap text-ink">{message.text}</p>}
    <p className="mt-1 text-right text-xs text-ink-faint">
      <time dateTime={message.sentAt}>{format(new Date(message.sentAt), 'p')}</time>
      {message.direction === 'OUTBOUND' && (
        <span className={`ml-2 ${message.status === 'FAILED' ? 'font-medium text-red-700' : ''}`}>{statusText(message)}</span>
      )}
    </p>
    {message.status === 'FAILED' && message.canRetry && onRetry && (
      <div className="mt-1 text-right">
        <button type="button" className="ui-btn ui-btn-secondary h-8 px-2.5 text-xs" disabled={retrying} onClick={onRetry} data-testid="whatsapp-retry">
          <RefreshCw size={14} aria-hidden="true" className={retrying ? 'animate-spin' : ''} />
          {retrying ? 'Sending…' : 'Retry'}
        </button>
      </div>
    )}
  </div>
);

/** Clear Chat removes the chat's messages and files from SEEAKK only. It asks first. */
const ClearChatDialog: React.FC<{ chat: WhatsAppChat; onClose: () => void; onCleared: () => void }> = ({ chat, onClose, onCleared }) => {
  const queryClient = useQueryClient();
  const clear = useMutation({
    mutationFn: () => clearWhatsAppChat(chat.id),
    onSuccess: ({ removed, remaining }) => {
      toast.success(
        remaining
          ? `Removed ${removed} message${removed === 1 ? '' : 's'} from SEEAKK. ${remaining} still being sent stay.`
          : `Removed ${removed} message${removed === 1 ? '' : 's'} from SEEAKK.`,
      );
      onCleared();
      onClose();
    },
    onError: (error) => toast.error(getWhatsAppErrorText(error)),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: WHATSAPP_CHATS_KEY }),
  });
  const titleId = `clear-chat-${chat.id}`;
  return (
    <DialogFrame labelledBy={titleId} onDismiss={clear.isPending ? undefined : onClose} className="max-w-md">
      <div className="space-y-3 p-5" data-testid="whatsapp-clear-dialog">
        <h2 id={titleId} className="ui-section-title">Clear this chat in SEEAKK?</h2>
        <p className="text-sm text-ink-soft">
          All messages and files of the chat with <strong className="text-ink">{getTitle(chat)}</strong> are removed from SEEAKK for everyone in
          your company. This cannot be undone.
        </p>
        <p className="text-sm text-ink-soft">
          WhatsApp is not changed: the customer and your WhatsApp phone keep their messages. The chat and its lead link stay, so new messages
          still arrive here.
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="ui-btn ui-btn-secondary" disabled={clear.isPending} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="ui-btn ui-btn-danger" disabled={clear.isPending} onClick={() => clear.mutate()} data-testid="whatsapp-clear-confirm">
            {clear.isPending ? 'Clearing…' : 'Clear chat'}
          </button>
        </div>
      </div>
    </DialogFrame>
  );
};

/** Why no introduction went to the customer, in words */
const INTRO_SKIPPED: Record<string, string> = {
  NO_STAFF_PHONE: 'has no phone number in their SEEAKK profile, so no introduction was sent',
  NO_STAFF_NAME: 'has no name in their SEEAKK profile, so no introduction was sent',
  WINDOW_CLOSED: 'was not introduced: the customer last wrote more than 24 hours ago and no approved Meta template is set',
  NO_PHONE_NUMBER: 'was not introduced: WhatsApp hides this customer\'s number',
  'Check the phone country code': 'was not introduced: check the phone country code of the lead',
};

/**
 * The salesperson responsible for the chat. Managers (WHATSAPP_CHAT_ASSIGN) assign, reassign or unassign it here;
 * everyone else sees who handles it. Replies always go out from the company's number.
 */
const AssignmentBar: React.FC<{ chat: WhatsAppChat }> = ({ chat }) => {
  const viewer = useAuthStore((state) => state.user);
  const canAssign = hasPermission(viewer, 'WHATSAPP_CHAT_ASSIGN');
  const queryClient = useQueryClient();
  const assignees = useQuery({ queryKey: WHATSAPP_ASSIGNEES_KEY, queryFn: getWhatsAppAssignees, enabled: canAssign, staleTime: 60_000 });
  const current = chat.assignedTo ?? null;
  const assign = useMutation({
    mutationFn: (userId: string | null) => assignWhatsAppChat(chat.id, userId),
    onSuccess: ({ changed, introduction }, userId) => {
      void queryClient.invalidateQueries({ queryKey: WHATSAPP_CHATS_KEY });
      if (!changed) return;
      if (!userId) {
        toast.success('The chat is back in the unassigned inbox.');
        return;
      }
      const name = assignees.data?.find(({ id }) => id === userId)?.name ?? 'The salesperson';
      if (introduction?.outcome === 'SKIPPED' && introduction.reason) {
        toast(`Assigned. ${name} ${INTRO_SKIPPED[introduction.reason] ?? 'was not introduced to the customer'}.`);
      } else if (introduction?.status === 'FAILED') {
        toast(`Assigned to ${name}. The introduction could not be sent; see the chat.`);
      } else if (introduction) {
        toast.success(`Assigned to ${name}. The customer was introduced to ${name}.`);
      } else {
        toast.success(`Assigned to ${name}.`);
      }
    },
    onError: (error) => {
      toast.error(getWhatsAppErrorText(error));
      void queryClient.invalidateQueries({ queryKey: WHATSAPP_CHATS_KEY });
    },
  });
  const options = assignees.data ?? [];

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line bg-accent-faint px-4 py-2 text-sm" data-testid="whatsapp-assignment-bar">
      <UserCheck size={16} aria-hidden="true" className="text-ink-faint" />
      {canAssign ? (
        <>
          <label htmlFor={`assignee-${chat.id}`} className="text-ink-soft">Salesperson</label>
          <select
            id={`assignee-${chat.id}`}
            className="ui-input h-9! w-auto min-w-44"
            data-testid="whatsapp-assignee-select"
            value={current?.id ?? ''}
            disabled={assign.isPending || assignees.isPending}
            onChange={(event) => assign.mutate(event.target.value || null)}
          >
            <option value="">Unassigned</option>
            {current && !options.some(({ id }) => id === current.id) && <option value={current.id}>{current.name ?? 'Former salesperson'}</option>}
            {options.map(({ id, name }) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
          {assign.isPending && <span className="ui-hint">Saving...</span>}
          {assignees.error && <span className="text-xs text-red-700">The salespeople could not be loaded.</span>}
        </>
      ) : (
        <span data-testid="whatsapp-assignee">{current ? `Handled by ${current.name ?? 'a salesperson'}` : 'Not assigned to a salesperson yet'}</span>
      )}
      <span className="ml-auto text-xs text-ink-faint">Replies are sent from your company's WhatsApp number.</span>
    </div>
  );
};

const ChatHeader: React.FC<{ chat: WhatsAppChat; onBack: () => void; onCleared: () => void }> = ({ chat, onBack, onCleared }) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const navigate = useNavigate();
  const viewer = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const [candidates, setCandidates] = useState<WhatsAppLeadCandidate[]>([]);
  const [ambiguous, setAmbiguous] = useState(false);
  const match = useMutation({
    mutationFn: (leadId?: string) => matchWhatsAppChat(chat.id, leadId),
    onSuccess: ({ chat: updated, candidates: nextCandidates, ambiguous: hasAmbiguous }) => {
      setCandidates(nextCandidates);
      setAmbiguous(hasAmbiguous);
      if (updated.lead) toast.success(`Linked to ${updated.lead.name}.`);
      else if (hasAmbiguous) toast('More than one lead has this number. Choose the correct lead to link the chat.');
      else toast('No lead has this number yet. Add the lead first, then check again.');
      void queryClient.invalidateQueries({ queryKey: WHATSAPP_CHATS_KEY });
    },
    onError: (error) => toast.error(getWhatsAppErrorText(error)),
  });
  const { lead } = chat;
  const details = lead && [lead.stage, lead.assignedTo && `Assigned to ${lead.assignedTo}`].filter(Boolean).join(' · ');

  return (
    <>
    <header className="flex items-center gap-3 border-b border-line px-4 py-3">
      <button type="button" onClick={onBack} aria-label="Back to the chats" className="ui-icon-btn lg:hidden">
        <ArrowLeft size={18} aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1">
        <h2 className="ui-section-title truncate">{getTitle(chat)}</h2>
        <p className="truncate text-xs text-ink-faint">
          {[lead && chat.customerName !== lead.name && chat.customerName, getContact(chat), details].filter(Boolean).join(' · ')}
        </p>
      </div>
      {hasPermission(viewer, 'WHATSAPP_CHAT_CLEAR') && (
        <button
          type="button"
          className="ui-icon-btn"
          aria-label="Clear chat in SEEAKK"
          title="Clear chat in SEEAKK"
          data-testid="whatsapp-clear-chat"
          onClick={() => setConfirmClear(true)}
        >
          <Eraser size={18} aria-hidden="true" />
        </button>
      )}
      {lead ? (
        <button
          type="button"
          className="ui-btn ui-btn-secondary"
          onClick={() => navigate('/leads', { state: { openLeadId: lead.id } })}
        >
          <UserRound size={16} aria-hidden="true" />
          Open lead
        </button>
      ) : (
        <div className="flex flex-wrap gap-2">
        {chat.customerPhone && hasPermission(viewer, 'LEADS_CREATE') && (
          <button
            type="button"
            data-testid="whatsapp-add-lead"
            className="ui-btn ui-btn-primary"
            onClick={() => navigate('/leads', { state: { openCreateLead: true, whatsappPrefill: { phone: chat.customerPhone, name: chat.customerName ?? '', conversationId: chat.id } } })}
          >
            <UserRound size={16} aria-hidden="true" />
            Add Lead
          </button>
        )}
        {chat.customerPhone && (
          <button type="button" className="ui-btn ui-btn-secondary" disabled={match.isPending} onClick={() => match.mutate(undefined)}>
            <RefreshCw size={16} aria-hidden="true" className={match.isPending ? 'animate-spin' : ''} />
            Check for a lead
          </button>
        )
        }
        </div>
      )}
    </header>
    <AssignmentBar chat={chat} />
    {chat.customerPhone && (
      <OptOutControl
        className="border-b border-line px-4 py-2"
        optedOut={Boolean(chat.optedOut)}
        canChange={hasPermission(viewer, 'WHATSAPP_CHAT_REPLY')}
        save={(optedOut) => setChatOptOut(chat.id, optedOut)}
        onSaved={() => void queryClient.invalidateQueries({ queryKey: WHATSAPP_CHATS_KEY })}
      />
    )}
    {ambiguous && candidates.length > 0 && (
      <section aria-label="Choose the matching lead" className="border-b border-line bg-amber-50 px-4 py-3">
        <p className="mb-2 text-sm font-medium text-amber-950">Several leads have this number. Select the correct lead to link this chat.</p>
        <div className="flex flex-wrap gap-2">
          {candidates.map((candidate) => (
            <button key={candidate.id} type="button" className="ui-btn ui-btn-secondary" disabled={match.isPending} onClick={() => match.mutate(candidate.id)}>
              {candidate.name}
            </button>
          ))}
        </div>
      </section>
    )}
    {confirmClear && <ClearChatDialog chat={chat} onClose={() => setConfirmClear(false)} onCleared={onCleared} />}
    </>
  );
};

const ChatPanel: React.FC<{ id: string; onBack: () => void }> = ({ id, onBack }) => {
  const viewer = useAuthStore((state) => state.user);
  const canReply = hasPermission(viewer, 'WHATSAPP_CHAT_REPLY');
  const [localMessages, setLocalMessages] = useState<WhatsAppChatMessage[]>([]);
  const lastReadSnapshot = useRef('');
  const queryClient = useQueryClient();
  const chat = useQuery({ queryKey: [...WHATSAPP_CHATS_KEY, 'chat', id], queryFn: () => getWhatsAppChat(id) });
  const history = useInfiniteQuery({
    queryKey: [...WHATSAPP_CHATS_KEY, 'messages', id],
    queryFn: ({ pageParam }) => getWhatsAppMessages(id, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: ({ items, hasMore }) => (hasMore ? items.at(-1)?.id : undefined),
  });
  const messages = (history.data?.pages ?? []).flatMap(({ items }) => items).reverse();
  const send = useMutation({
    mutationFn: (payload: { text: string; localId: string }) => sendWhatsAppMessage(id, payload.text),
    onSuccess: (message, payload) => {
      setLocalMessages((rows) => rows.map((row) => row.id === payload.localId ? message : row));
      void queryClient.invalidateQueries({ queryKey: [...WHATSAPP_CHATS_KEY, 'messages', id] });
      void queryClient.invalidateQueries({ queryKey: [...WHATSAPP_CHATS_KEY, 'list'] });
      void queryClient.invalidateQueries({ queryKey: [...WHATSAPP_CHATS_KEY, 'chat', id] });
    },
    onError: (error, payload) => {
      setLocalMessages((rows) => rows.map((row) => row.id === payload.localId ? { ...row, status: 'FAILED', statusAt: new Date().toISOString(), deliveryErrorCode: 'SEND_FAILED' } : row));
      toast.error(getWhatsAppErrorText(error));
      void queryClient.invalidateQueries({ queryKey: [...WHATSAPP_CHATS_KEY, 'messages', id] });
    },
  });
  const markRead = useMutation({
    mutationFn: ({ conversationId, throughMessageId }: { conversationId: string; throughMessageId: string }) => markWhatsAppConversationRead(conversationId, throughMessageId),
    // The badge in the list goes away
    onSuccess: (count) => {
      if (count > 0) void queryClient.invalidateQueries({ queryKey: [...WHATSAPP_CHATS_KEY, 'list'] });
    },
  });
  const retry = useMutation({
    mutationFn: (messageId: string) => retryWhatsAppMessage(id, messageId),
    onError: (error) => toast.error(getWhatsAppErrorText(error)),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [...WHATSAPP_CHATS_KEY, 'messages', id] });
      void queryClient.invalidateQueries({ queryKey: [...WHATSAPP_CHATS_KEY, 'list'] });
    },
  });
  const visibleMessages = [...messages, ...localMessages.filter((local) => !messages.some((message) => message.id === local.id))]
    .sort((a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime());

  useEffect(() => {
    if (!messages.length) return;
    const storedIds = new Set(messages.map(({ id: messageId }) => messageId));
    setLocalMessages((rows) => rows.some((row) => storedIds.has(row.id)) ? rows.filter((row) => !storedIds.has(row.id)) : rows);
  }, [messages]);

  // Everything up to the newest customer message on screen is read, for this user only (also older unread messages
  // not loaded yet). Only while the page is visible: a chat open in a background tab keeps its unread messages.
  const newestInboundId = [...messages].reverse().find(({ direction }) => direction === 'INBOUND')?.id;
  const [pageVisible, setPageVisible] = useState(() => document.visibilityState === 'visible');
  useEffect(() => {
    const update = () => setPageVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  useEffect(() => {
    if (!history.isSuccess || !chat.isSuccess || !newestInboundId || !pageVisible) return;
    const snapshot = `${id}:${newestInboundId}`;
    if (lastReadSnapshot.current === snapshot) return;
    lastReadSnapshot.current = snapshot;
    markRead.mutate({ conversationId: id, throughMessageId: newestInboundId });
  }, [id, newestInboundId, history.isSuccess, chat.isSuccess, pageVisible]);

  const sendText = (text: string) => {
    if (!canReply || !text || send.isPending) return;
    const localId = `local-ui:${crypto.randomUUID()}`;
    setLocalMessages((rows) => [...rows, {
      id: localId, conversationId: id, type: 'text', text, fileName: null, mimeType: null, hasMedia: false,
      direction: 'OUTBOUND', status: 'PENDING', statusAt: new Date().toISOString(), deliveryErrorCode: null, sentAt: new Date().toISOString(), referral: null,
    }]);
    send.mutate({ text, localId });
  };
  const refreshAfterSend = () => {
    void queryClient.invalidateQueries({ queryKey: [...WHATSAPP_CHATS_KEY, 'messages', id] });
    void queryClient.invalidateQueries({ queryKey: [...WHATSAPP_CHATS_KEY, 'list'] });
  };

  // Follows new messages, but stays in place when older ones are added above
  const scroller = useRef<HTMLDivElement>(null);
  const newestId = visibleMessages.at(-1)?.id;
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [newestId]);
  const loadOlder = async () => {
    const element = scroller.current;
    const fromBottom = element ? element.scrollHeight - element.scrollTop : 0;
    await history.fetchNextPage();
    requestAnimationFrame(() => {
      if (element) element.scrollTop = element.scrollHeight - fromBottom;
    });
  };

  const error = chat.error ?? history.error;
  return (
    <>
      {chat.data ? (
        <ChatHeader chat={chat.data} onBack={onBack} onCleared={() => setLocalMessages([])} />
      ) : (
        <div className="border-b border-line px-4 py-3 lg:hidden">
          <button type="button" onClick={onBack} aria-label="Back to the chats" className="ui-icon-btn">
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
        </div>
      )}
      {error && (
        <ErrorNote
          error={error}
          onRetry={() => {
            void chat.refetch();
            void history.refetch();
          }}
        />
      )}
      <div ref={scroller} tabIndex={0} aria-label="Messages" role="region" className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-canvas p-4">
        <p className="text-center text-xs text-ink-faint" data-testid="whatsapp-retention-note">
          Messages are kept in SEEAKK for {WHATSAPP_RETENTION_DAYS} days. WhatsApp keeps its own copy.
        </p>
        {history.isPending && <p className="ui-hint">Loading messages...</p>}
        {history.isSuccess && !visibleMessages.length && (
          <p className="py-6 text-center text-sm text-ink-soft" data-testid="whatsapp-no-messages">
            {chat.data?.clearedAt
              ? `This chat was cleared in SEEAKK on ${format(new Date(chat.data.clearedAt), 'd MMM yyyy, p')}. New messages will appear here.`
              : 'No messages in SEEAKK. New messages will appear here.'}
          </p>
        )}
        {history.hasNextPage && (
          <div className="text-center">
            <button type="button" className="ui-btn ui-btn-secondary" disabled={history.isFetchingNextPage} onClick={() => void loadOlder()}>
              {history.isFetchingNextPage ? 'Loading...' : 'Show older messages'}
            </button>
          </div>
        )}
        {visibleMessages.map((message, index) => {
          const day = formatDay(new Date(message.sentAt));
          const isNewDay = index === 0 || day !== formatDay(new Date(visibleMessages[index - 1].sentAt));
          return (
            <React.Fragment key={message.id}>
              {isNewDay && (
                <p className="py-1 text-center">
                  <span className="ui-chip">{day}</span>
                </p>
              )}
              <div className={`flex ${message.direction === 'OUTBOUND' ? 'justify-end' : 'justify-start'}`}>
                <MessageBubble
                  message={message}
                  onRetry={() => retry.mutate(message.id)}
                  retrying={retry.isPending && retry.variables === message.id}
                />
              </div>
            </React.Fragment>
          );
        })}
      </div>
      {canReply ? (
        <WhatsAppComposer
          conversationId={id}
          canSend={Boolean(chat.data?.customerPhone)}
          sendingText={send.isPending}
          onSendText={sendText}
          onFileMessage={(message) => {
            setLocalMessages((rows) => [...rows, message]);
            refreshAfterSend();
          }}
          onStoredFailure={refreshAfterSend}
        />
      ) : (
        <p className="border-t border-line px-4 py-2.5 text-center text-xs text-ink-faint">
          You do not have permission to reply to WhatsApp chats.
        </p>
      )}
    </>
  );
};

const EMPTY_TEXT: Record<WhatsAppChatFilter, string> = {
  all: 'No WhatsApp chats yet. They appear here when a customer writes to your business number.',
  matched: 'No chats with a lead yet.',
  unmatched: 'No unmatched chats.',
  ads: 'No chats from ads yet.',
};

const WhatsAppChatsPage: React.FC = () => {
  const user = useAuthStore((state) => state.user);
  const canViewAll = hasPermission(user, 'WHATSAPP_CHAT_VIEW_ALL');
  const canAssign = hasPermission(user, 'WHATSAPP_CHAT_ASSIGN');
  const canViewUnmatched = canViewAll || hasPermission(user, 'WHATSAPP_CHAT_VIEW_UNMATCHED');
  const availableFilters = FILTERS.filter(({ key }) => key !== 'unmatched' || canViewUnmatched);
  const availableScopes = SCOPES.filter(({ key }) => key !== 'unassigned' || canViewAll || canViewUnmatched);
  const [scope, setScope] = useState<WhatsAppChatScope>('all');
  const [salesperson, setSalesperson] = useState('');
  const assignees = useQuery({ queryKey: WHATSAPP_ASSIGNEES_KEY, queryFn: getWhatsAppAssignees, enabled: canAssign && canViewAll, staleTime: 60_000 });
  const [params, setParams] = useSearchParams();
  const openId = params.get('chat');
  const [filter, setFilter] = useState<WhatsAppChatFilter>('all');
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(draft.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [draft]);

  const chats = useInfiniteQuery({
    queryKey: [...WHATSAPP_CHATS_KEY, 'list', filter, scope, salesperson, search],
    queryFn: ({ pageParam }) =>
      getWhatsAppChats({ page: pageParam, search, filter, scope, ...(scope === 'all' && salesperson && { assignedToId: salesperson }) }),
    initialPageParam: 1,
    getNextPageParam: ({ pagination: { page, limit, total } }) => (page * limit < total ? page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
  // A chat that moved up between two page loads would be in the list twice
  const items = [...new Map((chats.data?.pages ?? []).flatMap((page) => page.items).map((chat) => [chat.id, chat])).values()];

  return (
    <DashboardLayout>
      <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col gap-4 p-4 sm:p-6">
        <div className={`items-center gap-3 ${openId ? 'hidden lg:flex' : 'flex'}`}>
          <div className="ui-kpi-icon">
            <WhatsAppIcon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="ui-page-title">WhatsApp Chats</h1>
            <p className="ui-hint">
              {canViewAll ? 'Every chat of your business number. Assign each chat to a salesperson.' : 'Chats assigned to you and chats of your leads.'}
            </p>
          </div>
        </div>

        <div className="ui-surface ui-solid flex min-h-0 flex-1 overflow-hidden">
          <section
            aria-label="Chats"
            className={`w-full min-w-0 flex-col border-line lg:flex lg:w-96 lg:shrink-0 lg:border-r ${openId ? 'hidden' : 'flex'}`}
          >
            <div className="space-y-3 border-b border-line p-4">
              <div className="relative">
                <Search size={16} aria-hidden="true" className="absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint" />
                <input
                  type="search"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Search name or number"
                  aria-label="Search chats"
                  maxLength={100}
                  className="ui-input pl-9"
                />
              </div>
              <div className="flex gap-2">
                <div className="ui-segment h-9 min-w-0 flex-1" role="group" aria-label="Whose chats">
                  {availableScopes.map(({ key, label }) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={scope === key}
                      data-testid={`whatsapp-scope-${key}`}
                      onClick={() => setScope(key)}
                      className="ui-segment-btn flex-1 justify-center px-1.5"
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {canAssign && canViewAll && scope === 'all' && (
                  <select
                    aria-label="Chats of one salesperson"
                    className="ui-input h-9! w-32 shrink-0"
                    data-testid="whatsapp-salesperson-filter"
                    value={salesperson}
                    onChange={(event) => setSalesperson(event.target.value)}
                  >
                    <option value="">Everyone</option>
                    {(assignees.data ?? []).map(({ id, name }) => (
                      <option key={id} value={id}>{name}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="ui-segment h-9 w-full" role="group" aria-label="Filter chats">
                {availableFilters.map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filter === key}
                    onClick={() => setFilter(key)}
                    className="ui-segment-btn flex-1 justify-center px-1.5"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {chats.error && <ErrorNote error={chats.error} onRetry={() => void chats.refetch()} />}
              {chats.isPending && <p className="ui-hint p-4">Loading chats...</p>}
              {chats.isSuccess && items.length === 0 && (
                <p className="ui-empty m-4">
                  {search ? 'No chats match your search.' : scope === 'mine' ? 'No chats are assigned to you.' : scope === 'unassigned' ? 'Every chat has a salesperson.' : EMPTY_TEXT[filter]}
                </p>
              )}
              <ul>
                {items.map((chat) => (
                  <ChatListItem key={chat.id} chat={chat} isActive={chat.id === openId} onOpen={() => setParams({ chat: chat.id })} />
                ))}
              </ul>
              {chats.hasNextPage && (
                <div className="p-4 text-center">
                  <button
                    type="button"
                    className="ui-btn ui-btn-secondary"
                    disabled={chats.isFetchingNextPage}
                    onClick={() => void chats.fetchNextPage()}
                  >
                    {chats.isFetchingNextPage ? 'Loading...' : 'Show more chats'}
                  </button>
                </div>
              )}
            </div>
          </section>

          <section aria-label="Messages of the chat" className={`min-w-0 flex-1 flex-col ${openId ? 'flex' : 'hidden lg:flex'}`}>
            {openId ? (
              <ChatPanel key={openId} id={openId} onBack={() => setParams({})} />
            ) : (
              <p className="m-auto p-6 text-center text-sm text-ink-soft">Choose a chat to read its messages.</p>
            )}
          </section>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default WhatsAppChatsPage;
