import React, { useMemo } from 'react';
import { Loader2 } from 'lucide-react';
import type { LeadStageMoves } from '../../../hooks/useLeadInlineEdit';
import { useLeadPipeline } from '../../../hooks/useLeadPipeline';
import { usePipelineDrag } from '../../../hooks/usePipelineDrag';
import type { LeadListItem } from '../../../types/lead.types';
import { formatCurrency } from '../../../utils/currency';
import { stageTone } from '../../../utils/stageTone';
import { DEFAULT_STAGE_COLOR } from '../../../utils/leadStageColor';
import LeadPipelineCard, { type LeadPipelineCardActions } from './LeadPipelineCard';
import { useLeadContactDialogs } from './useLeadContactDialogs';

interface LeadPipelineBoardProps extends LeadPipelineCardActions {
  /** With a stage filter, the other columns are empty and left out. */
  stageFilter?: string;
  stageMoves: LeadStageMoves;
}

const boardClass =
  'flex h-[72vh] min-h-[440px] snap-x snap-mandatory gap-3 overflow-x-auto pb-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:snap-none';
const columnClass =
  'flex w-[85%] shrink-0 snap-start flex-col overflow-hidden rounded-surface border border-white/80 shadow-card sm:w-80';
const messageClass = 'ui-surface px-4 py-16 text-center';

const BoardSkeleton = () => (
  <div className={boardClass} role="status" aria-label="Loading pipeline">
    {Array.from({ length: 5 }, (_, column) => (
      <div key={column} className={`${columnClass} animate-pulse gap-2 bg-white/50 p-2`}>
        <div className="h-10 rounded-control bg-white/70" />
        {Array.from({ length: 3 }, (__, card) => (
          <div key={card} className="h-40 rounded-surface bg-white/70" />
        ))}
      </div>
    ))}
  </div>
);

/** The filtered leads as one column per stage. */
const LeadPipelineBoard: React.FC<LeadPipelineBoardProps> = ({ stageFilter, stageMoves, ...cardActions }) => {
  const { data, isError, isFetching, refetch, loadMore, loadingColumns, cardsPerPage } = useLeadPipeline(true);
  const { contact, dialogs } = useLeadContactDialogs();

  const findLead = (leadId: string | null) => data?.leads.find((lead) => lead.id === leadId);
  const { isDragEnabled, draggedLeadId, overStageId, boardProps, startDrag, endDrag } = usePipelineDrag({
    canDrop: (leadId, stageId) => {
      const lead = findLead(leadId);
      return Boolean(lead && stageMoves.canDrag(lead) && stageMoves.canMoveTo(lead, stageId));
    },
    onDrop: (leadId, stageId) => {
      const lead = findLead(leadId);
      if (lead) stageMoves.moveTo(lead, stageId);
    },
  });
  const draggedLead = findLead(draggedLeadId);

  const columns = useMemo(() => {
    if (!data) return [];
    const cards = new Map<string, LeadListItem[]>(data.stages.map((stage) => [stage.id, []]));
    // Leads without an active stage belong to the "none" column.
    data.leads.forEach((lead) => (cards.get(lead.stageId ?? 'none') ?? cards.get('none'))?.push(lead));
    return data.stages
      .filter((stage) => !stageFilter || stage.id === stageFilter || stage.count > 0)
      .map((stage) => ({ ...stage, leads: cards.get(stage.id) ?? [] }));
  }, [data, stageFilter]);

  let content: React.ReactNode;
  if (!data) {
    content = isError && !isFetching ? (
      <div className={messageClass} role="alert">
        <h3 className="text-base font-semibold text-ink">Unable to load the pipeline.</h3>
        <button
          type="button"
          onClick={() => void refetch()}
          className="ui-btn ui-btn-primary mt-3"
        >
          Retry
        </button>
      </div>
    ) : (
      <BoardSkeleton />
    );
  } else if (data.pagination.total === 0) {
    content = (
      <div className={messageClass}>
        <h3 className="text-base font-semibold text-ink">No leads match the current filters</h3>
        <p className="mt-1 text-sm text-ink-faint">Adjust the filters, or create a new lead from the header action.</p>
      </div>
    );
  } else {
    content = (
      <div {...boardProps} data-dragging={draggedLeadId ? '' : undefined} className={boardClass} role="region" aria-label="Lead pipeline" tabIndex={0}>
        {columns.map((column) => {
          const isLoadingMore = loadingColumns.has(column.id);
          const hasMore = (data.loaded[column.id] ?? cardsPerPage) < column.count;
          const isBlocked = Boolean(
            draggedLead && !column.leads.includes(draggedLead) && !stageMoves.canMoveTo(draggedLead, column.id),
          );
          const tone = column.id === 'none' ? 'var(--color-gray-400)' : stageTone(column.color || DEFAULT_STAGE_COLOR);
          return (
            <section
              key={column.id}
              data-stage-id={column.id}
              aria-labelledby={`pipeline-column-${column.id}`}
              className={`${columnClass} ${overStageId === column.id ? 'bg-accent-soft outline-2 -outline-offset-2 outline-emerald-600' : 'bg-white/50'} ${
                isBlocked ? 'opacity-50' : ''
              }`}
            >
              <span className="h-1 shrink-0 opacity-80" style={{ backgroundColor: tone }} aria-hidden="true" />
              <header className="shrink-0 px-3 pt-2.5 pb-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: tone }}
                    aria-hidden="true"
                  />
                  <h3
                    id={`pipeline-column-${column.id}`}
                    className="truncate text-sm font-semibold text-ink"
                    title={column.name}
                  >
                    {column.name}
                  </h3>
                  <span className="ml-auto shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-xs font-medium text-ink-soft tabular-nums">
                    {column.count}
                    <span className="sr-only"> leads</span>
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-ink-soft">
                  Total amount <span className="font-medium text-ink tabular-nums">{formatCurrency(column.totalAmount)}</span>
                </p>
              </header>

              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-2 pt-1 pb-2">
                {column.leads.length === 0 && !hasMore && (
                  <p className="px-2 py-6 text-center text-sm text-ink-soft">No leads</p>
                )}
                {column.leads.map((lead) => (
                  <LeadPipelineCard
                    key={lead.id}
                    lead={lead}
                    contact={contact}
                    isDragEnabled={isDragEnabled}
                    canDrag={stageMoves.canDrag(lead)}
                    isDragging={lead.id === draggedLeadId}
                    onDragStart={startDrag}
                    onDragEnd={endDrag}
                    {...cardActions}
                  />
                ))}
                {hasMore && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isLoadingMore) void loadMore(column.id);
                    }}
                    aria-disabled={isLoadingMore}
                    aria-label={`Load more ${column.name} leads`}
                    className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full text-sm font-medium text-gray-700 hover:bg-white/80 aria-disabled:cursor-wait aria-disabled:opacity-60"
                  >
                    {isLoadingMore && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    {isLoadingMore ? 'Loading…' : 'Load more'}
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
    );
  }

  return (
    <>
      {content}
      {dialogs}
    </>
  );
};

export default LeadPipelineBoard;
