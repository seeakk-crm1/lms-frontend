// Made-up people and figures. It answers the app's axios instance inside the browser, so no request leaves it.
import { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';

const params = new URLSearchParams(window.location.search);
interface Call {
  path: string;
  query: Record<string, any>;
}
/**
 * scenario (Team Performance): ok | empty | error | slow | nobody
 * fail (the other parts): all = the whole summary, parts = some of its figures, capacity, users, pipelines; comma-separated
 */
export const mock = {
  scenario: params.get('scenario') ?? 'ok',
  fail: (params.get('fail') ?? '').split(','),
  calls: [] as Call[],
  dashboard: [] as Call[],
};
(window as any).mock = mock;

const photo = (hue: number) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="hsl(${hue} 35% 78%)"/><circle cx="24" cy="19" r="9" fill="hsl(${hue} 30% 42%)"/><path d="M6 48c0-12 8-18 18-18s18 6 18 18" fill="hsl(${hue} 30% 42%)"/></svg>`)}`;

const NAMES = ['Asha Menon', 'Ravi Kumar', 'Fathima Noor', 'Joseph Mathew', 'Lakshmi Priya Raveendran', 'Arun Das', 'Neha S', 'Vishnu P', 'Sara Ali', 'Manu Thomas', 'Divya R', 'Kiran Babu', 'Test User Without Deals', 'New Joiner'];
const AMOUNTS = [1845000, 1230500, 987000, 640000, 512250, 433000, 310000, 275000, 190000, 120000, 64000, 8000, 0, 0];
const ASSIGNED = [40, 2000000, 120, 4]; // leads, revenue, follow-ups, products
const ACHIEVED = [[52, 1700000, 111, 3], [40, 2100000, 120, 5], [30, 1000000, 90, 3], [28, 700000, 60, 2], null, [20, 400000, 60, 2], [22, 300000, 60, 2], [12, 200000, 40, 1], [8, 100000, 20, 1], [4, 100000, 10, 0], [0, 0, 0, 0], [36, 1800000, 100, 3], null, null];
const round = (value: number) => Math.round(value * 10) / 10;
const percentsOf = (achieved: number[]) => achieved.map((value, i) => (value / ASSIGNED[i]) * 100);
const PERCENTS = ACHIEVED.map((achieved) => achieved && round(percentsOf(achieved).reduce((sum, percent) => sum + Math.min(100, percent), 0) / ASSIGNED.length));
const USERS = NAMES.map((name, i) => ({
  id: `user-${i + 1}`,
  name,
  photoUrl: i % 3 === 0 ? photo(i * 40) : i === 1 ? 'data:image/png;base64,broken' : null,
  role: i === 0 ? 'Sales Manager' : 'Sales Executive',
  office: i % 2 ? 'Kozhikode' : 'Kochi',
  officeId: i % 2 ? 'office-2' : 'office-1',
}));

const day = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const text = (value: string) => new Date(`${value}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const now = new Date();
const monthStart = day(new Date(now.getFullYear(), now.getMonth(), 1));
const monthEnd = day(new Date(now.getFullYear(), now.getMonth() + 1, 0));
const PRESETS: Record<string, () => [Date, Date, string]> = {
  today: () => [now, now, `Today · ${text(day(now))}`],
  this_week: () => {
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    return [monday, sunday, `This week · ${text(day(monday))} – ${text(day(sunday))}`];
  },
  last_month: () => {
    const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return [first, new Date(now.getFullYear(), now.getMonth(), 0), `Last month · ${first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`];
  },
  this_quarter: () => {
    const first = new Date(now.getFullYear(), now.getMonth() - (now.getMonth() % 3), 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 3, 0);
    return [first, last, `This quarter · ${text(day(first))} – ${text(day(last))}`];
  },
};
const periodOf = ({ dateFrom, dateTo, period }: Record<string, any>) => {
  if (!dateFrom && !dateTo && PRESETS[period]) {
    const [from, to, label] = PRESETS[period]();
    return { from: day(from), to: day(to), isDefault: false, label };
  }
  if (!dateFrom && !dateTo) {
    return { from: monthStart, to: monthEnd, isDefault: true, label: `This month · ${now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}` };
  }
  const to = dateTo ?? day(now);
  return { from: dateFrom ?? null, to, isDefault: false, label: dateFrom ? `${text(dateFrom)} – ${text(to)}` : `Up to ${text(to)}` };
};

const canSeeRevenue = () => !params.has('perm') || params.get('perm')!.includes('VIEW_TOTAL_REVENUE');

const summary = (query: Record<string, any>) => {
  const revenue = query.view === 'revenue';
  const noRevenue = mock.scenario === 'empty' || (query.status && query.status !== 'CLOSED');
  const users = USERS.map((user, i) => ({
    ...user,
    value: revenue ? (noRevenue ? 0 : AMOUNTS[i]) : mock.scenario === 'empty' ? null : PERCENTS[i],
    count: revenue ? Math.ceil(AMOUNTS[i] / 400000) : 3,
  }))
    .filter((user) => mock.scenario !== 'nobody' && (!query.officeId || user.officeId === query.officeId) && (!query.userId || user.id === query.userId))
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || a.name.localeCompare(b.name));
  return { view: query.view, canSeeRevenue: canSeeRevenue(), period: periodOf(query), users };
};

const details = (id: string, query: Record<string, any>) => {
  const index = USERS.findIndex((user) => user.id === id);
  const revenue = canSeeRevenue();
  const overall = PERCENTS[index];
  const total = AMOUNTS[index];
  const deals = total
    ? [0.5, 0.3, 0.2].map((share, i) => ({
        lead: i === 1 ? null : { id: `lead-${index}-${i}`, name: ['Green Valley Solar', '', 'Backwater Interiors and Modular Kitchens Private Limited'][i] },
        closedOn: day(new Date(now.getFullYear(), now.getMonth(), 1)),
        amount: total * share,
      }))
    : [];
  return {
    user: USERS[index],
    canSeeRevenue: revenue,
    period: periodOf(query),
    targets: {
      overall,
      groups:
        overall === null
          ? []
          : [
              {
                cycleName: 'Monthly sales target',
                periodLabel: 'Month 1',
                startDay: monthStart,
                endDay: monthEnd,
                days: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(),
                rows: percentsOf(ACHIEVED[index]!).map((percent, i) => ({
                  category: ['LEADS', 'REVENUE', 'FOLLOW_UP', 'PRODUCTS'][i],
                  label: ['Contacted', 'Revenue', 'Follow-ups', 'Rooftop kit 5 kW'][i],
                  assigned: i === 1 && !revenue ? null : ASSIGNED[i],
                  achieved: i === 1 && !revenue ? null : ACHIEVED[index]![i],
                  percent: round(percent),
                })),
              },
            ],
    },
    revenue: revenue ? { total, count: deals.length, deals } : null,
  };
};

/**
 * Figures of 1 Dec 2026 – 31 Jan 2027 as the released and the new backend calculate them from the same seeded data:
 * today, total, closed or won, open balance, revenue, advance, users
 */
const FIGURES = { released: [2, 17, 9, 214000, 90000, 6000, 2], fixed: [2, 17, 9, 359000, 370000, 31000, 2] };
const CARDS = [
  ['today_leads', "Today's Leads", "Today's Leads", 'Today', '+2 vs yesterday', 'Target'],
  ['total_leads', 'Total Leads', 'Total Leads', 'Created in period', '15 added in last 30 days', 'Users'],
  ['closed_leads', 'Closed Leads', 'Won deals', 'Won in period', '3 won this week', 'CheckCircle2'],
  ['expected_revenue', 'Expected Revenue', 'Open pipeline balance (today)', 'Today', '18 open balances', 'IndianRupee'],
  ['revenue', 'Revenue', 'Revenue', 'Won in period', '3 won this week', 'IndianRupee'],
  ['total_advance', 'Total Advance', 'Total Advance', 'Approved in period', 'Approved advances', 'IndianRupee'],
  ['active_users', 'Active Users', 'Active Users', 'Today', '0 joined this week', 'TrendingUp'],
];

/** The dashboard around the section. `?released` answers like the backend before the filter fixes. */
const dashboardSummary = (query: Record<string, any>) => {
  const released = params.has('released');
  const values = FIGURES[released ? 'released' : 'fixed'];
  const failed = mock.fail.includes('parts') ? ['revenue', 'lead_growth', 'pipeline', 'activities', 'lob', 'meetings'] : [];
  const { from, to } = periodOf(query);
  const today = day(now);
  const end = released || to > today ? today : to;
  const days: string[] = [];
  const first = released ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6) : new Date(`${from ?? end}T00:00:00`);
  for (let at = first; day(at) <= end && days.length < 62; at = new Date(at.getFullYear(), at.getMonth(), at.getDate() + 1)) days.push(day(at));
  return {
    kpis: CARDS.map(([key, title, label, basis, growth, iconName], i) => ({
      key, title, label, basis, iconName, trend: 'up',
      growth: released && (query.dateFrom || query.dateTo) ? 'During selected period' : growth,
      value: failed.includes(key) ? 0 : values[i],
      ...(failed.includes(key) && { failed: true }),
      format: i > 2 && i < 6 ? 'currency' : undefined,
    })),
    failed,
    period: periodOf(query),
    leadGrowth: failed.length ? [] : days.map((name, i) => ({ name: text(name).slice(0, -5), leads: released ? (i === 6 ? 2 : 0) : [3, 0, 1, 2, 0, 4, 1][i % 7] })),
    leadGrowthUnit: 'day',
    pipeline: failed.length ? [] : [{ id: 'stage-2', name: 'New', count: 12, percent: 71, color: '#257638' }, { id: 'stage-1', name: 'Won', count: 3, percent: 18, color: '#55993a' }, { id: 'stage-3', name: 'LOB', count: 2, percent: 12, color: '#9ca3af' }],
    activities: failed.length || released ? [] : [{ id: 'a1', user: 'Asha Menon', action: 'closed lead', target: 'Green Valley Solar', time: '3 days ago', avatar: null, status: 'closed' }, { id: 'a2', user: 'Ravi Kumar', action: 'updated stage', target: 'Backwater Interiors', time: '12 days ago', avatar: null, status: 'assigned' }],
    lob: failed.length ? [] : [{ name: 'Contacted', lost: 2 }],
    meetings: failed.length ? [] : [{ id: 'f1', title: 'CALL - Green Valley Solar', time: '2:30 PM', type: 'call' }, ...(released ? [] : [{ id: 'f2', title: 'CALL - Old Town Motors', time: '4:00 PM', type: 'call' }])],
    meetingsTotal: failed.length ? 0 : 14,
    scheduleDateLabel: now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    pendingApprovals: 0,
    expectedRevenue: values[3],
  };
};

const others = (path: string): any => {
  if (path === '/dashboard/product-analytics') return { hasProducts: false, hasProductActivity: false, products: [], stats: {} };
  return [];
};

export const installMockApi = (api: AxiosInstance): void => {
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const path = (config.url ?? '').split('?')[0];
    const query = Object.fromEntries(Object.entries(config.params ?? {}).filter(([, value]) => value !== undefined && value !== ''));
    const answer = (status: number, data: unknown) => ({ data, status, statusText: '', headers: {}, config });
    if (path.startsWith('/dashboard/team-performance')) {
      mock.calls.push({ path, query });
      await new Promise((resolve) => setTimeout(resolve, mock.scenario === 'slow' ? 60_000 : 150));
      if (mock.scenario === 'error') throw new AxiosError('Mocked failure', 'ERR', config, null, answer(500, { success: false }) as any);
      const id = path.split('/users/')[1];
      return answer(200, { success: true, data: id ? details(id, query) : summary(query) });
    }
    const fails = (part: string) => {
      if (mock.fail.includes(part)) throw new AxiosError('Mocked failure', 'ERR', config, null, answer(500, { success: false }) as any);
    };
    if (path === '/dashboard/summary') {
      mock.dashboard.push({ path, query });
      await new Promise((resolve) => setTimeout(resolve, 150));
      fails('all');
      return answer(200, { success: true, data: dashboardSummary(query) });
    }
    if (path === '/dashboard/filter-users') {
      mock.dashboard.push({ path, query });
      fails('users');
      return answer(200, { success: true, data: USERS.filter(({ officeId }) => !query.officeId || officeId === query.officeId).map(({ id, name }) => ({ id, name })) });
    }
    if (path === '/followups/today-utilization') {
      fails('capacity');
      return answer(200, { success: true, data: { count: 14, limit: 30, limitEnabled: true } });
    }
    if (path.includes('pipeline')) fails('pipelines');
    if (path === '/leads/meta') return answer(200, { stages: [{ id: 'stage-1', label: 'Won' }], sources: [{ id: 'source-1', label: 'Website' }] });
    if (path.includes('offices')) return answer(200, { success: true, data: { offices: [{ id: 'office-1', name: 'Kochi', isActive: true }, { id: 'office-2', name: 'Kozhikode', isActive: true }] } });
    if (path.includes('assignees')) return answer(200, { success: true, data: USERS.map(({ id, name }) => ({ id, name })) });
    return answer(200, { success: true, data: others(path) });
  };
};
