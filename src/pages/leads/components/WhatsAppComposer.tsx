import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, FileText, Image as ImageIcon, Mic, Paperclip, RefreshCw, Send, Square, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { getWhatsAppChatTemplates, getWhatsAppErrorText, sendWhatsAppFile, WHATSAPP_CHATS_KEY } from '../../../services/whatsappChat.api';
import type { WhatsAppChatMessage, WhatsAppChatTemplate } from '../../../services/whatsappChat.api';
import { AudioPlayer, DocumentCard, formatBytes, formatDuration } from './WhatsAppMedia';

/**
 * The reply box of a WhatsApp chat: text, a photo/video or document with an optional caption, or a voice message.
 * Files are checked here for a quick answer; SEEAKK checks them again by their content before anything is sent.
 */

const MB = 1024 * 1024;
type Kind = 'image' | 'video' | 'document' | 'voice';

const RULES: Record<Exclude<Kind, 'voice'>, { extensions: string[]; types: string[]; max: number; limit: string }> = {
  image: { extensions: ['jpg', 'jpeg', 'png'], types: ['image/jpeg', 'image/png'], max: 5 * MB, limit: 'Photos can be up to 5 MB.' },
  video: { extensions: ['mp4', '3gp'], types: ['video/mp4', 'video/3gpp'], max: 16 * MB, limit: 'Videos can be up to 16 MB.' },
  document: {
    extensions: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt'],
    types: [],
    max: 100 * MB,
    limit: 'Documents can be up to 100 MB.',
  },
};
const PHOTO_VIDEO_ACCEPT = '.jpg,.jpeg,.png,.mp4,.3gp,image/jpeg,image/png,video/mp4,video/3gpp';
const DOCUMENT_ACCEPT = RULES.document.extensions.map((extension) => `.${extension}`).join(',');
const MAX_RECORDING_SEC = 10 * 60;

/** Which kind a chosen file is, or why it cannot be sent */
export const checkWhatsAppFile = (file: File, group: 'media' | 'document'): { kind: Exclude<Kind, 'voice'> } | { error: string } => {
  const extension = file.name.toLowerCase().match(/\.([a-z0-9]{1,5})$/)?.[1] ?? '';
  const kinds = group === 'media' ? (['image', 'video'] as const) : (['document'] as const);
  const kind = kinds.find((candidate) => RULES[candidate].extensions.includes(extension) || RULES[candidate].types.includes(file.type));
  if (!kind) {
    return {
      error: group === 'media'
        ? 'Choose a JPEG or PNG photo, or an MP4 or 3GPP video.'
        : 'Choose a PDF, Word, Excel, PowerPoint or text (.txt) file.',
    };
  }
  if (file.size === 0) return { error: 'This file is empty.' };
  if (file.size > RULES[kind].max) return { error: `${RULES[kind].limit} This file is ${formatBytes(file.size)}.` };
  return { kind };
};

interface Attachment {
  file: Blob;
  name: string;
  kind: Kind;
  previewUrl: string | null;
  durationSec?: number;
  /** A recording in a format WhatsApp does not show as a voice note (Safari records MP4/AAC) */
  notVoiceNote?: boolean;
}

type Upload = { phase: 'idle' } | { phase: 'uploading'; progress: number } | { phase: 'sending' } | { phase: 'failed'; error: string };

// ---------------------------------------------------------------- recording

/** Opus is what WhatsApp voice notes use. Firefox records it in OGG, Chrome and Edge in WebM (SEEAKK converts that). */
const RECORDING_TYPES = ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/mp4'];

const microphoneError = (error: unknown) => {
  const name = (error as { name?: string })?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Microphone access is blocked. Allow the microphone for this site (the icon in the address bar), then try again.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No microphone was found. Connect one and try again.';
  if (name === 'NotReadableError') return 'The microphone is in use by another program.';
  return 'The microphone could not be started.';
};

const useVoiceRecorder = (onRecorded: (attachment: Attachment) => void) => {
  const [state, setState] = useState<'idle' | 'starting' | 'recording'>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const keep = useRef(false);
  const startedAt = useRef(0);

  const release = () => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    recorder.current = null;
  };
  useEffect(() => () => {
    keep.current = false;
    if (recorder.current?.state === 'recording') recorder.current.stop();
    release();
  }, []);
  useEffect(() => {
    if (state !== 'recording') return undefined;
    const timer = window.setInterval(() => {
      const seconds = (Date.now() - startedAt.current) / 1000;
      setElapsed(seconds);
      if (seconds >= MAX_RECORDING_SEC) stop();
    }, 250);
    return () => window.clearInterval(timer);
  }, [state]);

  const start = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === 'undefined') {
      setError('This browser cannot record voice messages. Use a current Chrome, Edge, Firefox or Safari.');
      return;
    }
    const mimeType = RECORDING_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    if (!mimeType) {
      setError('This browser cannot record audio in a format WhatsApp accepts.');
      return;
    }
    setState('starting');
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (startError) {
      setState('idle');
      setError(microphoneError(startError));
      return;
    }
    const parts: Blob[] = [];
    const next = new MediaRecorder(stream.current, { mimeType, audioBitsPerSecond: 32_000 });
    next.ondataavailable = (event) => { if (event.data.size) parts.push(event.data); };
    next.onstop = () => {
      const seconds = (Date.now() - startedAt.current) / 1000;
      release();
      setState('idle');
      setElapsed(0);
      if (!keep.current) return;
      const file = new Blob(parts, { type: mimeType });
      if (seconds < 0.5 || !file.size) {
        setError('The recording was too short.');
        return;
      }
      const extension = mimeType.startsWith('audio/ogg') ? 'ogg' : mimeType.startsWith('audio/webm') ? 'webm' : 'm4a';
      onRecorded({
        file,
        name: `voice-message.${extension}`,
        kind: 'voice',
        previewUrl: URL.createObjectURL(file),
        durationSec: seconds,
        notVoiceNote: extension === 'm4a',
      });
    };
    recorder.current = next;
    keep.current = true;
    startedAt.current = Date.now();
    next.start(250);
    setState('recording');
  };

  const stop = () => {
    keep.current = true;
    if (recorder.current?.state === 'recording') recorder.current.stop();
  };
  const cancel = () => {
    keep.current = false;
    if (recorder.current?.state === 'recording') recorder.current.stop();
    else release();
  };
  return { state, elapsed, error, setError, start, stop, cancel };
};

// ---------------------------------------------------------------- the @ menu of saved Thank You replies

/** The "@word" being typed right before the caret, if any */
export const findMention = (value: string, caret: number): { start: number; query: string } | null => {
  const match = /(^|\s)@([^\s@]{0,40})$/.exec(value.slice(0, caret));
  return match ? { start: caret - match[2].length - 1, query: match[2] } : null;
};

interface PickerProps {
  conversationId: string;
  query: string;
  activeIndex: number;
  selected: string[];
  onActive: (index: number) => void;
  onToggle: (id: string) => void;
  onAdd: () => void;
  onClose: () => void;
  onTemplates: (templates: WhatsAppChatTemplate[]) => void;
}

const TemplatePicker: React.FC<PickerProps> = ({ conversationId, query, activeIndex, selected, onActive, onToggle, onAdd, onClose, onTemplates }) => {
  const templates = useQuery({
    queryKey: [...WHATSAPP_CHATS_KEY, 'templates', conversationId],
    queryFn: () => getWhatsAppChatTemplates(conversationId),
    staleTime: 30_000,
  });
  const needle = query.toLowerCase();
  const shown = (templates.data ?? []).filter(({ name, text }) => !needle || name.toLowerCase().includes(needle) || text.toLowerCase().includes(needle));
  useEffect(() => onTemplates(shown), [templates.data, query]);

  return (
    <div className="ui-pop absolute bottom-full left-0 right-0 z-30 mb-2 overflow-hidden rounded-control border border-line bg-white shadow-lg" data-testid="whatsapp-template-picker">
      <div className="flex items-center justify-between border-b border-line px-3 py-2">
        <p className="text-sm font-semibold text-ink" id={`templates-${conversationId}`}>Thank You templates</p>
        <button type="button" className="ui-icon-btn h-7 w-7" aria-label="Close the templates" onMouseDown={(event) => event.preventDefault()} onClick={onClose}>
          <X size={14} aria-hidden="true" />
        </button>
      </div>
      {templates.isPending && <p className="ui-hint px-3 py-3">Loading templates…</p>}
      {templates.isError && <p className="px-3 py-3 text-sm text-red-800" role="alert">{getWhatsAppErrorText(templates.error)}</p>}
      {templates.isSuccess && !shown.length && (
        <p className="px-3 py-3 text-sm text-ink-soft">
          {templates.data.length ? `No Thank You template matches "${query}".` : 'No active Thank You templates yet. Add one under Settings → WhatsApp Templates.'}
        </p>
      )}
      {shown.length > 0 && (
        <ul role="listbox" aria-multiselectable="true" aria-labelledby={`templates-${conversationId}`} className="max-h-56 overflow-y-auto py-1">
          {shown.map((template, index) => {
            const isSelected = selected.includes(template.id);
            return (
              <li
                key={template.id}
                id={`template-option-${template.id}`}
                role="option"
                aria-selected={isSelected}
                data-testid="whatsapp-template-option"
                className={`flex cursor-pointer items-start gap-2.5 px-3 py-2 ${index === activeIndex ? 'bg-accent-faint' : ''}`}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => onActive(index)}
                onClick={() => onToggle(template.id)}
              >
                <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${isSelected ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-line-strong bg-white'}`} aria-hidden="true">
                  {isSelected && <Check size={12} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{template.name}</span>
                  <span className="line-clamp-2 text-xs text-ink-soft">{template.text}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex items-center justify-between gap-2 border-t border-line px-3 py-2">
        <p className="hidden text-xs text-ink-faint sm:block">↑↓ move · Enter select · Ctrl+Enter add</p>
        <button
          type="button"
          className="ui-btn ui-btn-primary h-8 px-3 text-xs"
          data-testid="whatsapp-template-add"
          disabled={!selected.length}
          onMouseDown={(event) => event.preventDefault()}
          onClick={onAdd}
        >
          Add {selected.length ? `(${selected.length})` : ''}
        </button>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- the composer

interface Props {
  conversationId: string;
  /** False when the customer's number is hidden: nothing can be sent */
  canSend: boolean;
  sendingText: boolean;
  onSendText: (text: string) => void;
  /** A file message SEEAKK accepted (sent, mock-sent or failed with a retry) */
  onFileMessage: (message: WhatsAppChatMessage) => void;
  /** A send failed after SEEAKK stored the message: the chat shows it with its own Retry */
  onStoredFailure: () => void;
}

const WhatsAppComposer: React.FC<Props> = ({ conversationId, canSend, sendingText, onSendText, onFileMessage, onStoredFailure }) => {
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [upload, setUpload] = useState<Upload>({ phase: 'idle' });
  const [menuOpen, setMenuOpen] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const mediaInput = useRef<HTMLInputElement>(null);
  const documentInput = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const recorder = useVoiceRecorder((recorded) => replaceAttachment(recorded));
  const textBox = useRef<HTMLTextAreaElement>(null);
  // The @ menu: where the "@word" starts, what is typed after @, and the templates picked so far (in picking order)
  const [mention, setMention] = useState<{ start: number; query: string } | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const shownTemplates = useRef<WhatsAppChatTemplate[]>([]);
  const allTemplates = useRef(new Map<string, WhatsAppChatTemplate>());
  const closePicker = () => {
    setMention(null);
    setPicked([]);
    setActiveIndex(0);
  };
  const updateMention = (value: string, caret: number | null) => {
    const found = caret === null ? null : findMention(value, caret);
    if (!found) {
      if (mention) closePicker();
      return;
    }
    if (!mention || found.query !== mention.query) setActiveIndex(0);
    setMention(found);
  };
  const togglePicked = (id: string) => setPicked((ids) => (ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]));
  const addPicked = (ids = picked) => {
    if (!mention || !ids.length) return;
    const insert = ids.map((id) => allTemplates.current.get(id)?.text).filter(Boolean).join('\n\n');
    const end = mention.start + 1 + mention.query.length;
    const next = `${text.slice(0, mention.start)}${insert}${text.slice(end)}`;
    const limit = attachment ? 1024 : 4096;
    if (next.length > limit) {
      toast.error(`That would make the ${attachment ? 'caption' : 'message'} longer than ${limit} characters.`);
      return;
    }
    setText(next);
    closePicker();
    const caret = mention.start + insert.length;
    requestAnimationFrame(() => {
      textBox.current?.focus();
      textBox.current?.setSelectionRange(caret, caret);
    });
  };
  const onTextKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!mention) return;
    const shown = shownTemplates.current;
    if (event.key === 'Escape') {
      event.preventDefault();
      closePicker();
    } else if (event.key === 'ArrowDown' && shown.length) {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % shown.length);
    } else if (event.key === 'ArrowUp' && shown.length) {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + shown.length) % shown.length);
    } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      const active = shown[activeIndex];
      addPicked(picked.length ? picked : active ? [active.id] : []);
    } else if (event.key === 'Enter' && shown[activeIndex]) {
      event.preventDefault();
      togglePicked(shown[activeIndex].id);
    }
  };

  const busy = upload.phase === 'uploading' || upload.phase === 'sending';
  const replaceAttachment = (next: Attachment | null) => {
    setAttachment((previous) => {
      if (previous?.previewUrl) URL.revokeObjectURL(previous.previewUrl);
      return next;
    });
    setUpload({ phase: 'idle' });
    setFileError(null);
  };
  useEffect(() => () => { if (attachment?.previewUrl) URL.revokeObjectURL(attachment.previewUrl); }, [attachment]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (event: MouseEvent) => { if (!menu.current?.contains(event.target as Node)) setMenuOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [menuOpen]);

  const choose = (group: 'media' | 'document') => (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const checked = checkWhatsAppFile(file, group);
    if ('error' in checked) {
      setFileError(checked.error);
      return;
    }
    replaceAttachment({
      file,
      name: file.name,
      kind: checked.kind,
      previewUrl: checked.kind === 'document' ? null : URL.createObjectURL(file),
    });
  };

  const sendFile = async (current: Attachment) => {
    setUpload({ phase: 'uploading', progress: 0 });
    try {
      const message = await sendWhatsAppFile(conversationId, current.file, current.name, {
        caption: current.kind === 'voice' ? undefined : text.trim() || undefined,
        voice: current.kind === 'voice',
        durationSec: current.durationSec,
        onProgress: (progress) => setUpload(progress >= 100 ? { phase: 'sending' } : { phase: 'uploading', progress }),
      });
      replaceAttachment(null);
      if (current.kind !== 'voice') setText('');
      onFileMessage(message);
      if (message.status === 'FAILED') toast.error('The file was not sent. Use Retry on the message.');
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status === 502) {
        // SEEAKK stored the message, but WhatsApp did not take it: it is in the chat with its own Retry
        replaceAttachment(null);
        if (current.kind !== 'voice') setText('');
        toast.error('WhatsApp did not accept the file. Use Retry on the message.');
        onStoredFailure();
        return;
      }
      setUpload({ phase: 'failed', error: getWhatsAppErrorText(error) });
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSend || busy) return;
    if (attachment) {
      void sendFile(attachment);
      return;
    }
    const value = text.trim();
    if (!value || sendingText) return;
    setText('');
    onSendText(value);
  };

  const recording = recorder.state !== 'idle';
  const canSubmit = canSend && !busy && !recording && (attachment ? true : Boolean(text.trim()) && !sendingText);
  const captionAllowed = attachment?.kind !== 'voice';

  return (
    <div className="border-t border-line bg-white">
      {(fileError || recorder.error) && (
        <div role="alert" className="flex items-start gap-2 border-b border-red-100 bg-red-50 px-3 py-2 text-sm text-red-800" data-testid="whatsapp-composer-error">
          <p className="flex-1">{fileError ?? recorder.error}</p>
          <button type="button" className="ui-icon-btn h-7 w-7" aria-label="Close the message" onClick={() => { setFileError(null); recorder.setError(null); }}>
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      {attachment && (
        <section aria-label="Attachment" className="space-y-2 border-b border-line bg-canvas px-3 py-2.5" data-testid="whatsapp-attachment">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              {attachment.kind === 'image' && attachment.previewUrl && (
                <img src={attachment.previewUrl} alt="Photo to send" className="max-h-40 max-w-full rounded-lg object-contain" />
              )}
              {attachment.kind === 'video' && attachment.previewUrl && (
                <video src={attachment.previewUrl} controls playsInline preload="metadata" className="max-h-40 max-w-full rounded-lg bg-black" />
              )}
              {attachment.kind === 'document' && (
                <DocumentCard fileName={attachment.name} mimeType={attachment.file.type || null} size={attachment.file.size} />
              )}
              {attachment.kind === 'voice' && (
                <AudioPlayer src={attachment.previewUrl} durationSec={attachment.durationSec} label="recording" />
              )}
              <p className="mt-1 truncate text-xs text-ink-faint" data-testid="whatsapp-attachment-name">
                {attachment.kind === 'voice' ? `Voice message · ${formatDuration(attachment.durationSec)}` : attachment.name} · {formatBytes(attachment.file.size)}
              </p>
              {attachment.notVoiceNote && (
                <p className="text-xs text-amber-800">This browser records AAC audio: it arrives as an audio file, not as a voice note.</p>
              )}
            </div>
            <div className="flex shrink-0 gap-1">
              {attachment.kind !== 'voice' && (
                <button
                  type="button"
                  className="ui-icon-btn"
                  aria-label="Choose another file"
                  disabled={busy}
                  onClick={() => (attachment.kind === 'document' ? documentInput : mediaInput).current?.click()}
                >
                  <RefreshCw size={16} aria-hidden="true" />
                </button>
              )}
              <button type="button" className="ui-icon-btn" aria-label={attachment.kind === 'voice' ? 'Discard the recording' : 'Remove the file'} disabled={busy} onClick={() => replaceAttachment(null)}>
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
          {upload.phase === 'uploading' && (
            <div role="progressbar" aria-label="Upload" aria-valuemin={0} aria-valuemax={100} aria-valuenow={upload.progress} data-testid="whatsapp-upload-progress" className="space-y-1">
              <div className="h-1.5 overflow-hidden rounded-full bg-emerald-100">
                <div className="h-full rounded-full bg-emerald-600 transition-[width]" style={{ width: `${upload.progress}%` }} />
              </div>
              <p className="text-xs text-ink-soft">Uploading… {upload.progress}%</p>
            </div>
          )}
          {upload.phase === 'sending' && <p className="text-xs text-ink-soft" data-testid="whatsapp-upload-sending">Sending…</p>}
          {upload.phase === 'failed' && (
            <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-red-800" data-testid="whatsapp-upload-failed">
              <p className="flex-1">Not sent. {upload.error}</p>
              <button type="button" className="ui-btn ui-btn-secondary h-8 px-2.5 text-xs" onClick={() => void sendFile(attachment)}>
                Retry
              </button>
            </div>
          )}
        </section>
      )}

      {recorder.state === 'recording' && (
        <div className="flex items-center gap-3 border-b border-line bg-red-50 px-3 py-2" data-testid="whatsapp-recording">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" aria-hidden="true" />
          <p className="flex-1 text-sm font-medium text-red-900" role="status">
            Recording <span className="tabular-nums" data-testid="whatsapp-recording-time">{formatDuration(recorder.elapsed, true)}</span>
          </p>
          <button type="button" className="ui-btn ui-btn-secondary h-8 px-2.5 text-xs" onClick={recorder.cancel}>
            <Trash2 size={14} aria-hidden="true" />
            Cancel
          </button>
          <button type="button" className="ui-btn ui-btn-primary h-8 px-2.5 text-xs" onClick={recorder.stop}>
            <Square size={14} aria-hidden="true" />
            Stop
          </button>
        </div>
      )}

      <form onSubmit={submit} className="flex items-end gap-1.5 p-2 sm:gap-2 sm:p-3">
        <div className="relative" ref={menu}>
          <button
            type="button"
            className="ui-icon-btn h-11! w-11!"
            aria-label="Attach a file"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            data-testid="whatsapp-attach"
            disabled={!canSend || busy || recording}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <Paperclip size={18} aria-hidden="true" />
          </button>
          {menuOpen && (
            <div role="menu" className="ui-pop absolute bottom-12 left-0 z-20 w-52 overflow-hidden rounded-control border border-line bg-white py-1 shadow-lg">
              <button type="button" role="menuitem" className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent-faint" onClick={() => { setMenuOpen(false); mediaInput.current?.click(); }}>
                <ImageIcon size={16} aria-hidden="true" />
                Photo or video
              </button>
              <button type="button" role="menuitem" className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent-faint" onClick={() => { setMenuOpen(false); documentInput.current?.click(); }}>
                <FileText size={16} aria-hidden="true" />
                Document
              </button>
            </div>
          )}
          <input ref={mediaInput} type="file" accept={PHOTO_VIDEO_ACCEPT} className="hidden" data-testid="whatsapp-media-input" onChange={choose('media')} />
          <input ref={documentInput} type="file" accept={DOCUMENT_ACCEPT} className="hidden" data-testid="whatsapp-document-input" onChange={choose('document')} />
        </div>
        <div className="relative min-w-0 flex-1">
        {mention && (
          <TemplatePicker
            conversationId={conversationId}
            query={mention.query}
            activeIndex={activeIndex}
            selected={picked}
            onActive={setActiveIndex}
            onToggle={togglePicked}
            onAdd={() => addPicked()}
            onClose={closePicker}
            onTemplates={(templates) => {
              shownTemplates.current = templates;
              for (const template of templates) allTemplates.current.set(template.id, template);
              setActiveIndex((index) => (index < templates.length ? index : 0));
            }}
          />
        )}
        <textarea
          ref={textBox}
          aria-label={attachment && captionAllowed ? 'Caption' : 'WhatsApp reply'}
          aria-describedby={`reply-hint-${conversationId}`}
          aria-expanded={mention ? true : undefined}
          aria-activedescendant={mention && shownTemplates.current[activeIndex] ? `template-option-${shownTemplates.current[activeIndex].id}` : undefined}
          data-testid="whatsapp-reply-input"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            updateMention(event.target.value, event.target.selectionStart);
          }}
          onKeyDown={onTextKeyDown}
          onClick={(event) => updateMention(event.currentTarget.value, event.currentTarget.selectionStart)}
          onBlur={() => closePicker()}
          placeholder={
            !canSend ? 'This chat has no sendable phone number'
              : attachment ? (captionAllowed ? 'Add a caption (optional)…' : 'Voice messages have no caption')
                : 'Write a reply… (@ for saved replies)'
          }
          maxLength={attachment ? 1024 : 4096}
          rows={2}
          disabled={!canSend || busy || recording || !captionAllowed}
          className="ui-input min-h-11 w-full resize-y"
        />
        <span id={`reply-hint-${conversationId}`} className="sr-only">Type @ to add saved Thank You replies.</span>
        </div>
        <button
          type="button"
          className="ui-icon-btn h-11! w-11!"
          aria-label="Record a voice message"
          data-testid="whatsapp-record"
          disabled={!canSend || busy || recording || Boolean(attachment)}
          onClick={() => void recorder.start()}
        >
          <Mic size={18} aria-hidden="true" />
        </button>
        <button data-testid="whatsapp-send" type="submit" className="ui-btn ui-btn-primary h-11 min-w-11 justify-center px-3 sm:px-4" disabled={!canSubmit} aria-label="Send">
          <Send size={16} aria-hidden="true" className="sm:hidden" />
          <span className="hidden sm:inline">{busy || sendingText ? 'Sending…' : 'Send'}</span>
        </button>
      </form>
    </div>
  );
};

export default WhatsAppComposer;
