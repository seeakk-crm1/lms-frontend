import React, { useMemo } from 'react';
import { Loader2 } from 'lucide-react';
import type { LeadStageMoves } from '../../../hooks/useLeadInlineEdit';
import { useLeadPipeline } from '../../../hooks/useLeadPipeline';
import { usePipelineDrag } from '../../../hooks/usePipelineDrag';
import type { LeadListItem } from '../../../types/lead.types';
import { formatCurrency } from '../../../utils/currency';
import { DEFAULT_STAGE_COLOR } from '../../../utils/leadStageColor';
import LeadPipelineCard, { type LeadPipelineCardActions } from './LeadPipelineCard';
import { useLeadContactDialogs } from './useLeadContactDialogs';

interface LeadPipelineBoardProps extends LeadPipelineCardActions {
  /** With a stage filter, the other columns are empty and left out. */
  stageFilter?: string;
  stageMoves: LeadStageMoves;
}

const boardClass =
  'flex h-[72vh] min-h-[440px] snap-x snap-mandatory gap-3 overflow-x-auto pb-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:snap-none';
const columnClass =
  'flex w-[85%] shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-gray-200/90 sm:w-72';
const messageClass = 'rounded-xl border border-gray-200/90 bg-white px-4 py-16 text-center shadow-xs';

const BoardSkeleton = () => (
  <div className={boardClass} role="status" aria-label="Loading pipeline">
    {Array.from({ length: 5 }, (_, column) => (
      <div key={column} className={`${columnClass} animate-pulse bg-gray-50 gap-3 p-3`}>
        <div className="h-10 rounded-lg bg-gray-200" />
        {Array.from({ length: 3 }, (__, card) => (
          <div key={card} className="h-40 rounded-xl bg-gray-200/70" />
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
        <h3 className="text-base font-bold text-gray-900">Unable to load the pipeline.</h3>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 cursor-pointer rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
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
        <h3 className="text-base font-bold text-gray-900">No leads match the current filters</h3>
        <p className="mt-1 text-xs text-gray-500">Adjust the filters, or create a new lead from the header action.</p>
      </div>
    );
  } else {
    content = (
      <div {...boardProps} className={boardClass} role="region" aria-label="Lead pipeline" tabIndex={0}>
        {columns.map((column) => {
          const isLoadingMore = loadingColumns.has(column.id);
          const hasMore = (data.loaded[column.id] ?? cardsPerPage) < column.count;
          const isBlocked = Boolean(
            draggedLead && !column.leads.includes(draggedLead) && !stageMoves.canMoveTo(draggedLead, column.id),
          );
          return (
            <section
              key={column.id}
              data-stage-id={column.id}
              aria-labelledby={`pipeline-column-${column.id}`}
              className={`${columnClass} ${overStageId === column.id ? 'bg-emerald-50 outline-2 -outline-offset-2 outline-emerald-500' : 'bg-gray-50'} ${
                isBlocked ? 'opacity-50' : ''
              }`}
            >
              <header
                className="shrink-0 border-b border-t-[3px] border-b-gray-200/80 bg-white px-3 py-2.5"
                style={{ borderTopColor: column.color || (column.id === 'none' ? '#9ca3af' : DEFAULT_STAGE_COLOR) }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3
                    id={`pipeline-column-${column.id}`}
                    className="truncate text-sm font-bold text-gray-900"
                    title={column.name}
                  >
                    {column.name}
                  </h3>
                  <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-600">
                    {column.count}
                    <span className="sr-only"> leads</span>
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs font-medium text-gray-500">
                  Total amount <span className="font-bold text-gray-700">{formatCurrency(column.totalAmount)}</span>
                </p>
              </header>

              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
                {column.leads.length === 0 && !hasMore && (
                  <p className="px-2 py-6 text-center text-xs font-medium text-gray-400">No leads</p>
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
                    className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-100 aria-disabled:cursor-wait aria-disabled:opacity-60"
                  >
                    {isLoadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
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
