import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Activity, PlayCircle, PauseCircle, Rocket } from 'lucide-react';
import KpiTile from '../../common/KpiTile';
import {
  disableCapiConnection,
  resumeCapiConnection,
  type CapiOverview,
  type CapiOverviewConnection,
} from '../../../services/metaCapi.api';
import { HEALTH_TILES, connectionSummary, describeCapiError } from '../../../utils/metaCapiV2.ts';
import { KEY_MISSING_MESSAGE } from '../../../utils/metaCapi.ts';
import { ChipTone, ConfirmDialog, Notice, Spinner, useCapiAction, useCapiTime } from './shared';

/**
 * Overview tab: health of the last 30 days, live and paused connections, and per-connection Pause and Resume.
 * Going live is done in the wizard (step 3); a switched-off connection links there.
 */

const stateOf = (connection: Pick<CapiOverviewConnection, 'enabled' | 'sendStatus'>): 'active' | 'paused' | 'off' => {
  if (!connection.enabled) return 'off';
  return connection.sendStatus === 'ACTIVE' ? 'active' : 'paused';
};

const LABEL = { active: 'Live', paused: 'Paused', off: 'Off' } as const;

const OverviewPanel: React.FC<{
  overview: CapiOverview;
  onChanged: () => void;
  onGoLive: (connectionId: string) => void;
  headingId: string;
}> = ({ overview, onChanged, onGoLive, headingId }) => {
  const { format } = useCapiTime();
  const [pausing, setPausing] = useState<CapiOverviewConnection | null>(null);
  const [resumeError, setResumeError] = useState<{ id: string; text: string } | null>(null);
  const pause = useCapiAction();
  const resume = useCapiAction();
  const counts = overview.countsLast30Days ?? {};
  const total = overview.connections.length;
  const runKey = `overview-${overview.liveConnections}-${overview.pausedConnections}-${total}`;

  return (
    <section aria-labelledby={headingId} className="space-y-5" data-testid="capi-overview">
      {!overview.tokenKeyConfigured ? (
        <Notice tone="warning" title={KEY_MISSING_MESSAGE} testId="capi-key-missing">
          <p>Tokens cannot be saved, and sending cannot be switched on, until SEEAKK support finishes the server setup.</p>
        </Notice>
      ) : null}
      {!overview.senderEnabled ? (
        <Notice tone="info" title="Sending is not active on the SEEAKK server yet." testId="capi-sender-off">
          <p>You can set everything up now. Nothing is sent to Meta until SEEAKK support turns it on.</p>
        </Notice>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
        <span className="font-medium text-ink">{connectionSummary(overview, total)}</span>
        <span>Last success: {overview.lastSuccessAt ? format(overview.lastSuccessAt) : 'none yet'}</span>
      </div>

      <dl className="ui-stats" aria-label="Events in the last 30 days">
        {HEALTH_TILES.map((tile) => (
          <KpiTile
            key={tile.key}
            icon={<Activity size={16} />}
            label={tile.label}
            value={counts[tile.key] ?? 0}
            runKey={runKey}
            hint="Last 30 days"
            valueClassName={tile.key === 'FAILED' && (counts.FAILED ?? 0) > 0 ? 'text-red-700' : 'text-ink'}
          />
        ))}
      </dl>

      {overview.lastError ? (
        <Notice tone="error" title="The last error from Meta">
          <p className="break-words">{overview.lastError}</p>
        </Notice>
      ) : null}

      {total === 0 ? (
        <p className="rounded-control border border-dashed border-line px-4 py-6 text-center text-sm text-ink-soft">
          No connections yet. Use the setup wizard to add one.
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-control border border-line" data-testid="capi-overview-list">
          {overview.connections.map((connection) => {
            const state = stateOf(connection);
            const resumeFailed = resumeError?.id === connection.id ? resumeError.text : null;
            return (
              <li key={connection.id} className="space-y-2 p-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="truncate font-medium text-ink">{connection.name}</span>
                    <ChipTone tone={state}>{LABEL[state]}</ChipTone>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {connection.enabled && state === 'active' ? (
                      <button type="button" className="ui-btn ui-btn-secondary" onClick={() => setPausing(connection)}>
                        <PauseCircle size={14} aria-hidden="true" />
                        Pause
                      </button>
                    ) : null}
                    {connection.enabled && state === 'paused' ? (
                      <button
                        type="button"
                        className="ui-btn ui-btn-primary"
                        disabled={resume.pending}
                        onClick={async () => {
                          setResumeError(null);
                          const done = await resume.run(() => resumeCapiConnection(connection.id));
                          if (done) {
                            toast.success(`Sending resumed for "${connection.name}".`);
                            onChanged();
                          } else {
                            setResumeError({ id: connection.id, text: describeCapiError(resume.error) });
                          }
                        }}
                      >
                        {resume.pending ? <Spinner /> : <PlayCircle size={14} aria-hidden="true" />}
                        Resume
                      </button>
                    ) : null}
                    {!connection.enabled ? (
                      <button type="button" className="ui-btn ui-btn-secondary" onClick={() => onGoLive(connection.id)}>
                        <Rocket size={14} aria-hidden="true" />
                        Go live…
                      </button>
                    ) : null}
                  </div>
                </div>
                <p className="text-xs text-ink-soft">
                  {connection.allPages ? 'All Pages' : `${connection.pageCount} ${connection.pageCount === 1 ? 'Page' : 'Pages'}`} ·{' '}
                  {connection.ruleCount} {connection.ruleCount === 1 ? 'funnel event' : 'funnel events'} · Last success{' '}
                  {connection.lastSuccessAt ? format(connection.lastSuccessAt) : 'none yet'}
                </p>
                {connection.lastError ? <p className="text-xs break-words text-red-800">Last error: {connection.lastError}</p> : null}
                {state === 'paused' ? (
                  <p className="text-xs text-amber-900">
                    Meta refused the token or the dataset. Replace the token in Connections if needed, then choose Resume. Events wait
                    meanwhile.
                  </p>
                ) : null}
                {resumeFailed ? (
                  <p role="alert" className="text-xs font-medium text-red-800">
                    {resumeFailed}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {pausing ? (
        <ConfirmDialog
          title={`Pause "${pausing.name}"?`}
          confirmLabel="Pause sending"
          danger
          busy={pause.pending}
          error={pause.error}
          onCancel={() => setPausing(null)}
          onConfirm={async () => {
            const done = await pause.run(() => disableCapiConnection(pausing.id));
            if (done) {
              toast.success(`Sending paused for "${pausing.name}".`);
              setPausing(null);
              onChanged();
            }
          }}
        >
          <p>SEEAKK stops recording new events for this connection. Its dataset, token and funnel events stay saved. Switch it on again in the setup wizard.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
};

export default OverviewPanel;
