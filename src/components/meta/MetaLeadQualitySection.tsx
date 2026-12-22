import React, { useId, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Rocket, Settings2, TrendingUp } from 'lucide-react';
import useAuthStore from '../../store/useAuthStore';
import { isSuperAdmin } from '../../utils/permissions';
import { hasAnyPermission } from '../../utils/permission.util';
import {
  META_CAPI_V2_KEYS,
  getCapiOptions,
  getCapiOverview,
  listCapiConnections,
  type CapiConnectionView,
} from '../../services/metaCapi.api';
import { describeCapiError } from '../../utils/metaCapiV2.ts';
import { ChipTone, Notice, Spinner, useCapiTime } from './capi/shared';
import ConnectionsEditor from './capi/ConnectionsEditor';
import RulesEditor from './capi/RulesEditor';
import GoLivePanel from './capi/GoLivePanel';
import OverviewPanel from './capi/OverviewPanel';
import EventLogPanel from './capi/EventLogPanel';

/**
 * PO-71 v2: "Lead Quality (Conversions API)" inside the Meta Ads settings page.
 * Shown to the users who may open that page (LEAD_SOURCES_VIEW or SYSTEM_CONFIG, or superadmin), matching the backend
 * routes. Modes: Off (never set up: intro and "Start setup"), the three-step wizard, and the set-up tabs once a
 * connection exists. Tokens are write-only and are never shown, stored, logged or put in a query key.
 */

type Step = 1 | 2 | 3;
type Tab = 'overview' | 'rules' | 'connections' | 'log';

const STEPS: { step: Step; label: string }[] = [
  { step: 1, label: 'Connect' },
  { step: 2, label: 'Funnel events' },
  { step: 3, label: 'Test and go live' },
];

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'rules', label: 'Funnel events' },
  { id: 'connections', label: 'Connections' },
  { id: 'log', label: 'Event log' },
];

/** Overall state for the header chip: live when any connection sends, paused when only paused ones exist. */
const overallState = (connections: CapiConnectionView[]): { tone: 'active' | 'paused' | 'off'; label: string } => {
  if (connections.some((item) => item.enabled && item.sendStatus === 'ACTIVE')) return { tone: 'active', label: 'Active' };
  if (connections.some((item) => item.enabled)) return { tone: 'paused', label: 'Paused' };
  return { tone: 'off', label: 'Off' };
};

const OffIntro: React.FC<{ onStart: () => void }> = ({ onStart }) => (
  <section className="ui-surface ui-solid min-w-0 space-y-5 p-4 sm:p-5" aria-labelledby="capi-off-title" data-testid="capi-off">
    <div className="space-y-2">
      <h3 id="capi-off-title" className="ui-section-title">
        Send your pipeline results to Meta
      </h3>
      <p className="text-sm leading-6 text-ink-soft">
        SEEAKK tells Meta which Instant Form leads moved through your pipeline, for example to a site visit, Converted or Lost. Meta can then
        look for more people like the leads that progressed. This <strong className="font-semibold text-ink">may</strong> improve the quality
        of the leads your ads bring. It is not guaranteed.
      </p>
    </div>

    <div className="space-y-2 rounded-control border border-line bg-gray-50 p-4 text-sm text-ink-soft">
      <p className="font-medium text-ink">Before you start</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>Meta takes about 1 to 2 days to validate the events after the first ones arrive.</li>
        <li>Meta needs about 200 Meta leads a month, and at least 60% lead coverage (events sent for most of those leads).</li>
        <li>It works only for Instant Form leads from Facebook and Instagram that SEEAKK imported.</li>
        <li>It may improve lead quality. There is no guarantee.</li>
      </ul>
    </div>

    <ol className="grid gap-3 sm:grid-cols-3" aria-label="Setup in three steps">
      {STEPS.map((item) => (
        <li key={item.step} className="flex min-w-0 items-start gap-3 rounded-control border border-line p-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-emerald-800" aria-hidden="true">
            {item.step}
          </span>
          <span className="min-w-0 text-sm">
            <span className="block font-medium text-ink">{item.label}</span>
            <span className="text-xs text-ink-soft">
              {item.step === 1
                ? 'Dataset ID, token and the Meta Pages it covers.'
                : item.step === 2
                  ? 'Map SEEAKK stages to event names.'
                  : 'Send a test event, then switch sending on.'}
            </span>
          </span>
        </li>
      ))}
    </ol>

    <div>
      <button type="button" className="ui-btn ui-btn-primary" onClick={onStart}>
        <Rocket size={14} aria-hidden="true" />
        Start setup
      </button>
    </div>
  </section>
);

const LeadQualityContent: React.FC = () => {
  const queryClient = useQueryClient();
  const { timeZone } = useCapiTime();
  const headingBase = useId();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const [tab, setTab] = useState<Tab>('overview');
  const [connectionId, setConnectionId] = useState<string | null>(null);
  const [testSendOk, setTestSendOk] = useState<Record<string, boolean>>({});
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ overview: null, rules: null, connections: null, log: null });

  const optionsQuery = useQuery({ queryKey: META_CAPI_V2_KEYS.options, queryFn: getCapiOptions });
  const connectionsQuery = useQuery({ queryKey: META_CAPI_V2_KEYS.connections, queryFn: listCapiConnections });
  const connections = connectionsQuery.data ?? [];
  const hasConnections = connections.length > 0;
  const overviewQuery = useQuery({
    queryKey: META_CAPI_V2_KEYS.overview,
    queryFn: getCapiOverview,
    enabled: hasConnections || wizardOpen,
  });

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['meta-capi-v2'] });
  };

  if (optionsQuery.isPending || connectionsQuery.isPending) {
    return (
      <div className="ui-surface flex items-center gap-2 p-5 text-sm text-ink-soft" role="status">
        <Spinner /> Loading lead quality settings…
      </div>
    );
  }

  if (optionsQuery.isError || connectionsQuery.isError) {
    const failed = optionsQuery.isError ? optionsQuery : connectionsQuery;
    return (
      <Notice
        tone="error"
        title={describeCapiError(failed.error)}
        testId="capi-load-error"
        action={
          <button
            type="button"
            className="ui-btn ui-btn-secondary"
            onClick={() => {
              if (optionsQuery.isError) void optionsQuery.refetch();
              if (connectionsQuery.isError) void connectionsQuery.refetch();
            }}
          >
            Try again
          </button>
        }
      />
    );
  }

  const options = optionsQuery.data!;
  const selectedId = connections.some((item) => item.id === connectionId) ? connectionId : (connections[0]?.id ?? null);
  const selected = connections.find((item) => item.id === selectedId) ?? null;
  const overall = overallState(connections);
  const mode: 'off' | 'wizard' | 'tabs' = wizardOpen ? 'wizard' : hasConnections ? 'tabs' : 'off';
  const overview = overviewQuery.data;
  const overviewLoadError = overviewQuery.isError ? describeCapiError(overviewQuery.error) : null;

  const openWizardAt = (next: Step, id?: string) => {
    if (id) setConnectionId(id);
    setStep(next);
    setWizardOpen(true);
  };

  const tabLabelId = (id: Tab) => `${headingBase}-tab-${id}`;
  const panelId = `${headingBase}-panel`;

  const onTabKey = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = -1;
    if (event.key === 'ArrowRight') next = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = TABS.length - 1;
    if (next < 0) return;
    event.preventDefault();
    setTab(TABS[next].id);
    tabRefs.current[TABS[next].id]?.focus();
  };

  const connectionEditorId = `${headingBase}-connections`;
  const rulesId = `${headingBase}-rules`;
  const liveId = `${headingBase}-live`;

  return (
    <div className="space-y-4">
      <div className="ui-surface ui-solid flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between" data-testid="capi-header">
        <div className="flex min-w-0 items-start gap-3">
          <span className="ui-icon-tile-soft" aria-hidden="true">
            <TrendingUp size={18} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="capi-title" className="ui-section-title">
                Lead Quality (Conversions API)
              </h2>
              <ChipTone tone={overall.tone}>{overall.label}</ChipTone>
            </div>
            <p className="mt-1 text-sm text-ink-soft">
              Tell Meta which Instant Form leads progressed, so your ads can look for more people like them.
            </p>
          </div>
        </div>
        {mode === 'tabs' ? (
          <button type="button" className="ui-btn ui-btn-secondary shrink-0" onClick={() => openWizardAt(1)}>
            <Settings2 size={14} aria-hidden="true" />
            Setup wizard
          </button>
        ) : null}
        {mode === 'wizard' && hasConnections ? (
          <button type="button" className="ui-btn ui-btn-secondary shrink-0" onClick={() => setWizardOpen(false)}>
            Back to overview
          </button>
        ) : null}
      </div>

      {mode === 'off' ? <OffIntro onStart={() => openWizardAt(1)} /> : null}

      {mode === 'wizard' ? (
        <section className="ui-surface ui-solid min-w-0 space-y-5 p-4 sm:p-5" aria-labelledby={`${headingBase}-wizard`} data-testid="capi-wizard">
          <h3 id={`${headingBase}-wizard`} className="sr-only">
            Setup wizard
          </h3>
          <nav aria-label="Setup steps">
            <ol className="grid gap-2 sm:grid-cols-3">
              {STEPS.map((item) => {
                const locked = item.step > 1 && !hasConnections;
                return (
                  <li key={item.step}>
                    <button
                      type="button"
                      aria-current={step === item.step ? 'step' : undefined}
                      disabled={locked}
                      onClick={() => setStep(item.step)}
                      className={`flex w-full items-center gap-2 rounded-control border px-3 py-2 text-left text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 ${
                        step === item.step ? 'border-brand bg-accent-faint font-medium text-ink' : 'border-line text-ink-soft hover:bg-gray-50'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          step === item.step ? 'bg-brand text-white' : 'bg-gray-100 text-ink-soft'
                        }`}
                        aria-hidden="true"
                      >
                        {item.step}
                      </span>
                      <span className="min-w-0">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
            {!hasConnections ? <p className="mt-2 text-xs text-ink-faint">Steps 2 and 3 unlock after you add a connection.</p> : null}
          </nav>

          {step === 1 ? (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-ink">Step 1: Connect</h4>
              <ConnectionsEditor
                options={options}
                connections={connections}
                tokenKeyConfigured={overview?.tokenKeyConfigured ?? true}
                onChanged={refreshAll}
                headingId={connectionEditorId}
              />
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-ink">Step 2: Funnel events</h4>
              <RulesEditor
                options={options}
                connections={connections}
                connectionId={selectedId}
                onSelectConnection={setConnectionId}
                onChanged={refreshAll}
                headingId={rulesId}
              />
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-ink">Step 3: Test and go live</h4>
              <GoLivePanel
                connections={connections}
                connection={selected}
                overview={overview}
                overviewError={overviewLoadError}
                testSendOk={testSendOk}
                onSelect={setConnectionId}
                onTestSendOk={(id) => setTestSendOk((current) => ({ ...current, [id]: true }))}
                onChanged={refreshAll}
                headingId={liveId}
              />
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-between">
            <div>
              {step > 1 ? (
                <button type="button" className="ui-btn ui-btn-secondary" onClick={() => setStep((step - 1) as Step)}>
                  <ChevronLeft size={14} aria-hidden="true" />
                  Back
                </button>
              ) : null}
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              {step < 3 ? (
                <button
                  type="button"
                  className="ui-btn ui-btn-primary"
                  disabled={step === 1 && !hasConnections}
                  onClick={() => setStep((step + 1) as Step)}
                >
                  Next
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              ) : (
                <button type="button" className="ui-btn ui-btn-secondary" onClick={() => setWizardOpen(false)}>
                  Finish and view overview
                </button>
              )}
            </div>
          </div>
          {step === 1 && !hasConnections ? <p className="text-xs text-ink-faint sm:text-right">Add a connection to continue.</p> : null}
        </section>
      ) : null}

      {mode === 'tabs' ? (
        <section className="space-y-4" aria-label="Lead quality set-up" data-testid="capi-tabs">
          <div role="tablist" aria-label="Lead quality views" className="ui-segment flex-wrap">
            {TABS.map((item, index) => (
              <button
                key={item.id}
                ref={(element) => {
                  tabRefs.current[item.id] = element;
                }}
                id={tabLabelId(item.id)}
                role="tab"
                type="button"
                aria-selected={tab === item.id}
                aria-controls={panelId}
                tabIndex={tab === item.id ? 0 : -1}
                className="ui-segment-btn"
                onClick={() => setTab(item.id)}
                onKeyDown={(event) => onTabKey(event, index)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div id={panelId} role="tabpanel" aria-labelledby={tabLabelId(tab)} className="min-w-0">
            {tab === 'overview' ? (
              overview ? (
                <OverviewPanel
                  overview={overview}
                  onChanged={refreshAll}
                  onGoLive={(id) => openWizardAt(3, id)}
                  headingId={`${headingBase}-overview`}
                />
              ) : overviewQuery.isError ? (
                <Notice
                  tone="error"
                  title={overviewLoadError ?? 'The overview could not load.'}
                  testId="capi-overview-error"
                  action={
                    <button type="button" className="ui-btn ui-btn-secondary" onClick={() => overviewQuery.refetch()}>
                      Try again
                    </button>
                  }
                />
              ) : (
                <p className="flex items-center gap-2 text-sm text-ink-soft" role="status">
                  <Spinner /> Loading overview…
                </p>
              )
            ) : null}

            {tab === 'rules' ? (
              <RulesEditor
                options={options}
                connections={connections}
                connectionId={selectedId}
                onSelectConnection={setConnectionId}
                onChanged={refreshAll}
                headingId={rulesId}
              />
            ) : null}

            {tab === 'connections' ? (
              <ConnectionsEditor
                options={options}
                connections={connections}
                tokenKeyConfigured={overview?.tokenKeyConfigured ?? true}
                onChanged={refreshAll}
                headingId={connectionEditorId}
              />
            ) : null}

            {tab === 'log' ? (
              <EventLogPanel
                connections={connections}
                timeZone={timeZone}
                connectionId={selectedId}
                onConnectionChange={setConnectionId}
                onChanged={refreshAll}
                headingId={`${headingBase}-log`}
              />
            ) : null}
          </div>
        </section>
      ) : null}

    </div>
  );
};

/**
 * Same rule as the Meta Ads page and the backend routes: LEAD_SOURCES_VIEW or SYSTEM_CONFIG (the SUPERADMIN or * key, or the
 * superadmin role, also pass). Anyone else sees nothing new.
 */
const MetaLeadQualitySection: React.FC = () => {
  const user = useAuthStore((state) => state.user);
  const permissions = Array.isArray(user?.permissions) ? (user?.permissions as string[]) : [];
  const canUse =
    isSuperAdmin(user) || hasAnyPermission(permissions, ['LEAD_SOURCES_VIEW', 'SYSTEM_CONFIG']) || permissions.includes('*');
  if (!canUse) return null;
  return (
    <section aria-labelledby="capi-title" data-testid="capi-section">
      <LeadQualityContent />
    </section>
  );
};

export default MetaLeadQualitySection;
