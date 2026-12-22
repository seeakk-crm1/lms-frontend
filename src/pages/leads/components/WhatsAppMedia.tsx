import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Download, FileText, Loader2, Pause, Play, Video, X } from 'lucide-react';
import toast from 'react-hot-toast';
import DialogFrame from '../../../components/common/DialogFrame';
import { getWhatsAppErrorText, getWhatsAppMessageMedia, WHATSAPP_CHATS_KEY } from '../../../services/whatsappChat.api';
import type { WhatsAppChatMessage, WhatsAppMedia } from '../../../services/whatsappChat.api';

/** Photos, videos, voice messages and documents in a WhatsApp chat. Files are fetched with the login, never by a public link. */

export const formatBytes = (bytes: number | null | undefined) => {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
};

/** `elapsed`: a running clock (whole seconds passed), not the length of a recording (nearest second) */
export const formatDuration = (seconds: number | null | undefined, elapsed = false) => {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--';
  const whole = Math.max(0, elapsed ? Math.floor(seconds) : Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

const DOCUMENT_LABELS: Record<string, string> = {
  'application/pdf': 'PDF',
  'application/msword': 'Word',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word',
  'application/vnd.ms-excel': 'Excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel',
  'application/vnd.ms-powerpoint': 'PowerPoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PowerPoint',
  'text/plain': 'Text',
};
export const getFileTypeLabel = (mimeType: string | null | undefined, fileName?: string | null) =>
  (mimeType && DOCUMENT_LABELS[mimeType]) ?? fileName?.match(/\.([a-z0-9]{1,5})$/i)?.[1]?.toUpperCase() ?? 'File';

/** The file of a message as an object URL while the message is on screen */
const useMediaUrl = (message: WhatsAppChatMessage, enabled: boolean) => {
  const query = useQuery({
    queryKey: ['whatsapp-media', message.conversationId, message.id],
    queryFn: () => getWhatsAppMessageMedia(message.conversationId, message.id),
    enabled,
    staleTime: Infinity,
    gcTime: 5 * 60_000,
    retry: false,
  });
  const url = useMemo(() => (query.data ? URL.createObjectURL(query.data) : null), [query.data]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return { ...query, url };
};

export const downloadWhatsAppFile = async (message: WhatsAppChatMessage) => {
  try {
    const blob = await getWhatsAppMessageMedia(message.conversationId, message.id, true);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = message.media?.fileName || message.fileName || `whatsapp-${message.type}`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    toast.error(getWhatsAppErrorText(error));
  }
};

const DownloadButton: React.FC<{ message: WhatsAppChatMessage; label?: string }> = ({ message, label = 'Download' }) => (
  <button type="button" className="ui-btn ui-btn-secondary h-8 px-2.5 text-xs" onClick={() => void downloadWhatsAppFile(message)}>
    <Download size={14} aria-hidden="true" />
    {label}
  </button>
);

const LoadError: React.FC<{ error: unknown; onRetry: () => void }> = ({ error, onRetry }) => (
  <div role="status" className="my-1 space-y-2 text-sm text-ink-soft">
    <p>{getWhatsAppErrorText(error)}</p>
    <button type="button" className="ui-btn ui-btn-secondary h-8 px-2.5 text-xs" onClick={onRetry}>Try again</button>
  </div>
);

// ---------------------------------------------------------------- voice and audio

/** Play/pause, progress and length. `src` may arrive only after the first press of Play. */
export const AudioPlayer: React.FC<{
  src: string | null;
  durationSec: number | null | undefined;
  label: string;
  loading?: boolean;
  onNeedSource?: () => void;
}> = ({ src, durationSec, label, loading = false, onNeedSource }) => {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [length, setLength] = useState<number | null>(durationSec ?? null);
  const wantsToPlay = useRef(false);

  useEffect(() => { if (durationSec) setLength(durationSec); }, [durationSec]);
  useEffect(() => {
    // Started before the file was there: play as soon as it is
    if (src && wantsToPlay.current && audio.current) {
      wantsToPlay.current = false;
      void audio.current.play().catch(() => setPlaying(false));
    }
  }, [src]);

  const toggle = () => {
    const element = audio.current;
    if (!src) {
      wantsToPlay.current = true;
      onNeedSource?.();
      return;
    }
    if (!element) return;
    if (element.paused) void element.play().catch(() => toast.error('This audio cannot be played in this browser. Download it instead.'));
    else element.pause();
  };

  const total = length && Number.isFinite(length) ? length : null;
  return (
    <div className="flex min-w-[14rem] max-w-full items-center gap-2.5 py-1" data-testid="whatsapp-audio-player">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? `Pause ${label}` : `Play ${label}`}
        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-emerald-600 text-white transition-colors hover:bg-emerald-700 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        {loading ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} className="ml-0.5" aria-hidden="true" />}
      </button>
      <input
        type="range"
        aria-label={`${label}: position`}
        min={0}
        max={total ?? 1}
        step={0.1}
        value={Math.min(position, total ?? 1)}
        disabled={!src || !total}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (audio.current) audio.current.currentTime = next;
          setPosition(next);
        }}
        className="h-1.5 min-w-0 flex-1 cursor-pointer accent-emerald-600 disabled:cursor-default"
      />
      <span className="w-[4.75rem] shrink-0 text-right text-xs tabular-nums text-ink-faint">
        {playing || position > 0 ? `${formatDuration(position, true)} / ` : ''}{formatDuration(total)}
      </span>
      {src && (
        <audio
          ref={audio}
          src={src}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => { setPlaying(false); setPosition(0); }}
          onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
          onLoadedMetadata={(event) => { if (Number.isFinite(event.currentTarget.duration)) setLength(event.currentTarget.duration); }}
          className="hidden"
        />
      )}
    </div>
  );
};

const AudioMessage: React.FC<{ message: WhatsAppChatMessage; media: WhatsAppMedia }> = ({ message, media }) => {
  const [requested, setRequested] = useState(false);
  const file = useMediaUrl(message, requested);
  if (file.error) return <LoadError error={file.error} onRetry={() => void file.refetch()} />;
  return (
    <div className="space-y-1">
      <AudioPlayer
        src={file.url}
        durationSec={media.durationSec}
        label={media.voice ? 'voice message' : 'audio'}
        loading={file.isFetching}
        onNeedSource={() => setRequested(true)}
      />
      <p className="flex items-center gap-2 text-xs text-ink-faint">
        {media.voice ? 'Voice message' : `Audio${media.fileName ? ` · ${media.fileName}` : ''}`}
        {!media.voice && <DownloadButton message={message} />}
      </p>
    </div>
  );
};

// ---------------------------------------------------------------- photos and videos

const ImageMessage: React.FC<{ message: WhatsAppChatMessage; media: WhatsAppMedia }> = ({ message, media }) => {
  const file = useMediaUrl(message, true);
  const [open, setOpen] = useState(false);
  const alt = media.fileName || (message.direction === 'INBOUND' ? 'Photo from the customer' : 'Photo sent to the customer');
  if (file.error) return <LoadError error={file.error} onRetry={() => void file.refetch()} />;
  if (!file.url) return <div className="my-1 flex h-40 w-56 max-w-full items-center justify-center rounded-lg bg-canvas text-sm text-ink-faint">Loading photo…</div>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Open the photo" className="my-1 block cursor-zoom-in rounded-lg focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none">
        <img src={file.url} alt={alt} data-testid="whatsapp-image" className="max-h-72 max-w-full rounded-lg object-contain" />
      </button>
      {open && (
        <DialogFrame labelledBy={`photo-${message.id}`} onDismiss={() => setOpen(false)} className="max-w-5xl">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 id={`photo-${message.id}`} className="ui-section-title truncate">{media.fileName || 'Photo'}</h2>
            <div className="flex gap-2">
              <DownloadButton message={message} />
              <button type="button" className="ui-icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="flex max-h-[80vh] justify-center overflow-auto bg-canvas p-3">
            <img src={file.url} alt={alt} className="max-h-[76vh] max-w-full object-contain" />
          </div>
        </DialogFrame>
      )}
    </>
  );
};

const VideoMessage: React.FC<{ message: WhatsAppChatMessage; media: WhatsAppMedia }> = ({ message, media }) => {
  const [requested, setRequested] = useState(false);
  const file = useMediaUrl(message, requested);
  if (file.error) return <LoadError error={file.error} onRetry={() => void file.refetch()} />;
  if (!file.url) {
    return (
      <button
        type="button"
        onClick={() => setRequested(true)}
        disabled={file.isFetching}
        data-testid="whatsapp-video-placeholder"
        className="my-1 flex h-40 w-60 max-w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg bg-slate-800 text-sm text-white transition-opacity hover:opacity-90"
      >
        {file.isFetching ? <Loader2 size={28} className="animate-spin" aria-hidden="true" /> : <Play size={28} aria-hidden="true" />}
        <span className="flex items-center gap-1.5 text-xs">
          <Video size={14} aria-hidden="true" />
          {file.isFetching ? 'Loading video…' : `Play video${media.size ? ` · ${formatBytes(media.size)}` : ''}`}
        </span>
      </button>
    );
  }
  return (
    <div className="my-1 space-y-1">
      <video src={file.url} controls autoPlay playsInline preload="metadata" data-testid="whatsapp-video" className="max-h-80 max-w-full rounded-lg bg-black" />
      <DownloadButton message={message} />
    </div>
  );
};

// ---------------------------------------------------------------- documents

export const DocumentCard: React.FC<{
  fileName: string;
  mimeType: string | null;
  size: number | null;
  unverified?: boolean;
  action?: React.ReactNode;
}> = ({ fileName, mimeType, size, unverified = false, action }) => (
  <div className="my-1 flex max-w-full items-center gap-3 rounded-lg border border-line bg-white/70 p-2.5" data-testid="whatsapp-document">
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${unverified ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
      {unverified ? <AlertTriangle size={20} aria-hidden="true" /> : <FileText size={20} aria-hidden="true" />}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-medium text-ink" title={fileName}>{fileName}</span>
      <span className="block text-xs text-ink-faint">
        {[unverified ? 'Unverified file' : getFileTypeLabel(mimeType, fileName), formatBytes(size)].filter(Boolean).join(' · ')}
      </span>
    </span>
    {action}
  </div>
);

const DocumentMessage: React.FC<{ message: WhatsAppChatMessage; media: WhatsAppMedia }> = ({ message, media }) => (
  <>
    <DocumentCard
      fileName={media.fileName || 'Document'}
      mimeType={media.mimeType}
      size={media.size}
      unverified={!media.verified}
      action={<DownloadButton message={message} />}
    />
    {!media.verified && (
      <p className="text-xs text-amber-800">SEEAKK could not confirm what kind of file this is. Open it only if you trust the sender.</p>
    )}
  </>
);

/** Asks SEEAKK to fetch a file from WhatsApp again, then shows the chat with it */
const FetchAgainButton: React.FC<{ message: WhatsAppChatMessage }> = ({ message }) => {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="ui-btn ui-btn-secondary h-8 px-2.5 text-xs"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await getWhatsAppMessageMedia(message.conversationId, message.id);
          await queryClient.invalidateQueries({ queryKey: [...WHATSAPP_CHATS_KEY, 'messages', message.conversationId] });
        } catch (error) {
          toast.error(getWhatsAppErrorText(error));
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? 'Trying…' : 'Try again'}
    </button>
  );
};

// ---------------------------------------------------------------- one message's file

const KIND_LABEL: Record<string, string> = { image: 'photo', sticker: 'sticker', video: 'video', audio: 'audio', document: 'document' };

export const MessageMedia: React.FC<{ message: WhatsAppChatMessage }> = ({ message }) => {
  const media: WhatsAppMedia = message.media ?? {
    status: 'STORED', mimeType: message.mimeType, fileName: message.fileName, size: null, durationSec: null, voice: false, verified: true, typeMismatch: false,
  };
  const kind = KIND_LABEL[message.type] ?? 'file';
  if (media.status === 'PENDING') {
    return <p className="my-1 flex items-center gap-2 text-sm text-ink-soft"><Loader2 size={14} className="animate-spin" aria-hidden="true" />Receiving {media.voice ? 'voice message' : kind}…</p>;
  }
  if (media.status === 'FAILED') {
    return (
      <div className="my-1 space-y-1.5 text-sm text-ink-soft">
        <p>WhatsApp did not deliver this {kind}. It may have expired.</p>
        <FetchAgainButton message={message} />
      </div>
    );
  }
  // An unverified file is never shown inline, whatever the message says it is
  if (!media.verified) return <DocumentMessage message={message} media={media} />;
  if ((message.type === 'image' || message.type === 'sticker') && media.mimeType?.startsWith('image/')) return <ImageMessage message={message} media={media} />;
  if (message.type === 'video' && media.mimeType?.startsWith('video/')) return <VideoMessage message={message} media={media} />;
  if (message.type === 'audio' && media.mimeType?.startsWith('audio/')) return <AudioMessage message={message} media={media} />;
  return <DocumentMessage message={message} media={media} />;
};
