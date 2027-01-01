// Made-up people and figures. It answers the app's axios instance inside the browser, so no request leaves it.
import { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';

const params = new URLSearchParams(window.location.search);
/** ok | empty | error | slow | nobody */
export const mock = { scenario: params.get('scenario') ?? 'ok', calls: [] as { path: string; query: Record<string, any> }[] };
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
const periodOf = ({ dateFrom, dateTo }: Record<string, any>) => {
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

/** Enough of the other dashboard data to draw the page around the section */
const others = (path: string): any => {
  if (path === '/dashboard/summary') {
    const kpi = (title: string, value: number, iconName: string, format = 'number') => ({ title, value, growth: '+0%', trend: 'up', iconName, format });
    return {
      kpis: [kpi("Today's Leads", 6, 'Users'), kpi('Total Leads', 48, 'Users'), kpi('Closed Leads', 9, 'CheckCircle'), kpi('Revenue', 6614750, 'DollarSign', 'currency')],
      leadGrowth: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((name, i) => ({ name, leads: 4 + ((i * 3) % 7) })),
      pipeline: [{ name: 'New', count: 20, percent: 60, color: '#257638' }, { name: 'Contacted', count: 13, percent: 40, color: '#55993a' }],
      activities: [], lob: [], meetings: [], scheduleDateLabel: 'Today', range: '7d', pendingApprovals: 0, expectedRevenue: 0,
    };
  }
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
    if (path === '/leads/meta') return answer(200, { stages: [{ id: 'stage-1', label: 'Won' }], sources: [{ id: 'source-1', label: 'Website' }] });
    if (path.includes('offices')) return answer(200, { success: true, offices: [{ id: 'office-1', name: 'Kochi', isActive: true }, { id: 'office-2', name: 'Kozhikode', isActive: true }], data: [] });
    if (path.includes('assignees')) return answer(200, { success: true, data: USERS.map(({ id, name }) => ({ id, name })) });
    return answer(200, { success: true, data: others(path) });
  };
};
