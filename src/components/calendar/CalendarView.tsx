import React, { useMemo, useState } from 'react';
import { eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import {
  calendarShowsFollowUps,
  calendarShowsLeads,
  type CalendarContentFilter,
  type FollowUp,
  type FollowUpView,
} from '../../types/followup.types';
import CalendarDetailsModal from './CalendarDetailsModal';
import { stageTone } from '../../utils/stageTone';

type SummaryDay = {
  date: string;
  leadsCreated: number;
  leadsCreatedByStage: Array<{ stageId: string; count: number; name: string; color: string; shortForm?: string }>;
  totalFollowUps: number;
  stageTransitions: Array<{ stageId: string; count: number; name: string; color: string; shortForm?: string }>;
  stageFollowUps: Array<{
    stageId: string;
    count: number;
    name: string;
    color: string;
    overdueExtendedCount?: number;
    overdueHistoryCount?: number;
    shortForm?: string;
  }>;

};

const calendarStageLabel = (stage: { shortForm?: string; name: string }) => stage.shortForm || stage.name;

interface Props {
  view: FollowUpView;
  contentFilter: CalendarContentFilter;
  selectedDate: string;
  summary: SummaryDay[];
  onSelectDate: (date: string) => void;
  onComplete: (followUp: FollowUp) => void;
  onOpenFollowUp: (followUp: FollowUp) => void;
  onOpenLead: (lead: any) => void;
}

const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const CalendarView: React.FC<Props> = ({
  view,
  contentFilter,
  selectedDate,
  summary = [],
  onSelectDate,
  onComplete,
  onOpenFollowUp,
  onOpenLead,
}) => {
  const selected = parseISO(selectedDate);
  const [detailsModal, setDetailsModal] = useState<{
    isOpen: boolean;
    date: string;
    type: string;
    stageId?: string;
    title: string;
    expectedCount?: number;
    overdueExtendedOnly?: boolean;
  }>({ isOpen: false, date: '', type: '', title: '' });

  const showFollowUps = calendarShowsFollowUps(contentFilter);
  const showLeads = calendarShowsLeads(contentFilter);

  const summaryMap = useMemo(
    () =>
      summary.reduce<Record<string, SummaryDay>>((acc, item) => {
        acc[item.date] = item;
        return acc;
      }, {}),
    [summary],
  );

  const monthDays = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(startOfMonth(selected), { weekStartsOn: 1 }),
        end: endOfWeek(endOfMonth(selected), { weekStartsOn: 1 }),
      }),
    [selected],
  );

  const openDetails = (
    date: string,
    type: string,
    title: string,
    stageId?: string,
    expectedCount?: number,
    overdueExtendedOnly?: boolean,
  ) => {
    setDetailsModal({ isOpen: true, date, type, stageId, title, expectedCount, overdueExtendedOnly });
  };

  if (view !== 'month') {
    return (
      <div className="flex flex-col items-center justify-center ui-surface p-10 text-center">
        <p className="text-sm text-ink-faint">The advanced calendar redesign only supports Month view currently.</p>
      </div>
    );
  }

  return (
    <>
      <div className="ui-surface p-4 md:p-6">
        <div className="mb-3 grid grid-cols-7 gap-1 sm:gap-2">
          {dayNames.map((day) => (
            <div key={day} className="px-2 text-center text-xs text-ink-faint">
              {day}
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={format(selected, 'yyyy-MM')}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="grid grid-cols-7 gap-1 sm:gap-2"
          >
            {monthDays.map((day) => {
              const key = format(day, 'yyyy-MM-dd');
              const data = summaryMap[key];
              const isCurrentMonth = isSameMonth(day, selected);

              return (
                <motion.div
                  key={key}
                  className={`flex min-h-24 min-w-0 flex-col rounded-control border p-1 sm:min-h-36 sm:p-2 transition-colors ${
                    isCurrentMonth
                      ? 'border-accent/15 bg-canvas hover:border-accent/50 hover:bg-white'
                      : 'border-transparent bg-canvas opacity-85'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => onSelectDate(day.toISOString())}
                      className={`text-sm font-semibold hover:text-emerald-700 ${isCurrentMonth ? 'text-ink' : 'text-ink-faint'}`}
                    >
                      {format(day, 'dd')}
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto">
                    {showFollowUps
                      ? data?.stageFollowUps?.map((sf) => {
                          const isOverdueChip = (sf.overdueHistoryCount ?? sf.overdueExtendedCount ?? 0) > 0;
                          const chipColor = isOverdueChip ? '#dc2626' : stageTone(sf.color);

                          return (
                            <button
                              key={`fup-${sf.stageId}-${isOverdueChip ? 'overdue' : 'normal'}`}
                              onClick={() =>
                                openDetails(
                                  key,
                                  'STAGE_FOLLOWUPS',
                                  `${calendarStageLabel(sf)} Follow-Up - ${sf.count}`,
                                  sf.stageId,
                                  sf.count,
                                )
                              }
                              className={`flex w-full cursor-pointer items-center gap-1.5 rounded-md border px-1.5 py-1 text-left text-xs transition-colors ${
                                isOverdueChip ? 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100' : 'border-line bg-white text-gray-700 hover:bg-accent-faint'
                              }`}
                            >
                              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: chipColor }} aria-hidden="true" />
                              <span className="min-w-0 flex-1 truncate max-sm:sr-only">
                                {calendarStageLabel(sf)} Follow-Up - {sf.count}
                              </span>
                              <span className="font-semibold tabular-nums">{sf.count}</span>
                            </button>
                          );
                        })
                      : null}

                    {showLeads ? (
                      <>
                        {data?.leadsCreatedByStage?.map((st) => (
                          <button
                            key={`lead-create-${st.stageId}`}
                            onClick={() =>
                              openDetails(key, 'LEAD_STAGE_CREATED', `${calendarStageLabel(st)} Created - ${st.count}`, st.stageId, st.count)
                            }
                            className="flex w-full cursor-pointer items-center gap-1.5 rounded-md border border-line bg-white px-1.5 py-1 text-left text-xs text-gray-700 transition-colors hover:bg-accent-faint"
                            >
                              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: stageTone(st.color) }} aria-hidden="true" />
                              <span className="min-w-0 flex-1 truncate max-sm:sr-only">
                                {calendarStageLabel(st)} Created - {st.count}
                              </span>
                              <span className="font-semibold tabular-nums">{st.count}</span>
                          </button>
                        ))}

                        {data?.stageTransitions?.map((st) => (
                          <button
                            key={`trans-${st.stageId}`}
                            onClick={() =>
                              openDetails(key, 'STAGE_CREATED', `${calendarStageLabel(st)} Created - ${st.count}`, st.stageId, st.count)
                            }
                            className="flex w-full cursor-pointer items-center gap-1.5 rounded-md border border-line bg-white px-1.5 py-1 text-left text-xs text-gray-700 transition-colors hover:bg-accent-faint"
                            >
                              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: stageTone(st.color) }} aria-hidden="true" />
                              <span className="min-w-0 flex-1 truncate max-sm:sr-only">
                                {calendarStageLabel(st)} Created - {st.count}
                              </span>
                              <span className="font-semibold tabular-nums">{st.count}</span>
                          </button>
                        ))}
                      </>
                    ) : null}
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>

      <CalendarDetailsModal
        isOpen={detailsModal.isOpen}
        date={detailsModal.date}
        type={detailsModal.type}
        stageId={detailsModal.stageId}
        title={detailsModal.title}
        expectedCount={detailsModal.expectedCount}
        overdueExtendedOnly={detailsModal.overdueExtendedOnly}
        onClose={() => setDetailsModal({ ...detailsModal, isOpen: false })}
        onOpenFollowUp={onOpenFollowUp}
        onCompleteFollowUp={onComplete}
        onOpenLead={onOpenLead}
      />
    </>
  );
};

export default React.memo(CalendarView);
