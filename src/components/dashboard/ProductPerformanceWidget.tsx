import React, { useEffect, useState, useCallback } from 'react';
import {
  Package,
  TrendingUp,
  Award,
  DollarSign,
  BarChart3,
  X,
  User,
  Users,
  Calendar,
  Layers,
  ArrowUpRight,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react';
import {
  getProductAnalytics,
  type ProductPerformanceItem,
  type ProductPerformanceResponse,
  type DashboardSummaryFilters,
} from '../../services/dashboard.api';
import useDashboardStore from '../../store/useDashboardStore';
import { formatCurrency } from '../../utils/currency';
import LeadViewDrawer from '../../pages/leads/components/LeadViewDrawer';

export default function ProductPerformanceWidget() {
  const dashboardFilters = useDashboardStore((state) => state.filters);
  const selectedOfficeId = useDashboardStore((state) => state.selectedOfficeId);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ProductPerformanceResponse['data'] | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<ProductPerformanceItem | null>(null);
  const [activeLead, setActiveLead] = useState<any | null>(null);

  const mergedFilters = React.useMemo<DashboardSummaryFilters>(
    () => ({
      ...dashboardFilters,
      officeId: selectedOfficeId || dashboardFilters.officeId,
    }),
    [dashboardFilters, selectedOfficeId],
  );

  const fetchAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getProductAnalytics(mergedFilters);
      if (res.success && res.data) {
        setData(res.data);
      } else {
        setData(null);
      }
    } catch (err: any) {
      console.error('Error fetching product performance analytics:', err);
      setError('Unable to load Product Analytics.');
    } finally {
      setLoading(false);
    }
  }, [mergedFilters]);

  useEffect(() => {
    void fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading && !data) {
    return (
      <div className="ui-surface p-5 animate-pulse space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-surface bg-gray-100" />
          <div className="space-y-2">
            <div className="h-4 w-48 rounded bg-gray-200" />
            <div className="h-3 w-64 rounded bg-gray-100" />
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-24 rounded-surface bg-gray-50 border border-line" />
          ))}
        </div>
        <div className="h-64 rounded-surface bg-gray-50 border border-line" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-surface border border-rose-100 bg-rose-50/50 p-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-surface bg-rose-100 text-rose-600 flex items-center justify-center font-medium">
            !
          </div>
          <div>
            <p className="text-sm font-semibold text-rose-900">{error}</p>
            <p className="text-xs text-rose-700 font-semibold mt-0.5">Please check your network connection and try again.</p>
          </div>
        </div>
        <button
          onClick={() => void fetchAnalytics()}
          className="flex items-center gap-2 px-4 py-2 rounded-control bg-white border border-rose-200 text-xs font-medium text-rose-800 hover:bg-rose-100 transition-colors"
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
      </div>
    );
  }

  if (!data || !data.hasProducts) {
    return (
      <div className="ui-surface p-8 text-center">
        <div className="mx-auto h-14 w-14 rounded-surface bg-accent-faint text-emerald-700 flex items-center justify-center mb-4">
          <Package className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-semibold text-ink">No products available yet</h3>
        <p className="mt-1.5 text-sm font-semibold text-ink-faint max-w-md mx-auto">
          Create products from <span className="font-medium text-emerald-700">Master Configuration → Products</span> to enable product-wise analytics.
        </p>
      </div>
    );
  }

  const { stats, products, hasProductActivity } = data;

  const maxRevenue = Math.max(...products.map((p) => p.totalRevenue), 1);

  return (
    <div className="ui-surface space-y-5 p-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="ui-section-title">Product Performance Analytics</h3>
          <p className="ui-hint mt-0.5">Real-time performance of products across all leads.</p>
        </div>

        <button
          onClick={() => void fetchAnalytics()}
          className="ui-btn ui-btn-secondary self-start sm:self-auto"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh Metrics
        </button>
      </div>

      {/* Summary KPI Cards Above Chart */}
      {stats && (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            { label: 'Products', value: stats.totalProducts, detail: 'Total Active Products' },
            { label: 'Best Seller', value: stats.bestSellerName, detail: `${stats.bestSellerLeadCount} Leads Associated` },
            { label: 'Highest Revenue', value: formatCurrency(stats.highestRevenueAmount), detail: stats.highestRevenueName },
            { label: 'Lowest Performer', value: stats.lowestPerformerName, detail: formatCurrency(stats.lowestPerformerRevenue) },
            { label: 'Avg Product Rev', value: formatCurrency(stats.avgProductRevenue), detail: 'Per Product Average' },
          ].map((stat) => (
            <div key={stat.label} className="ui-tile min-w-0 last:col-span-2 lg:last:col-span-1">
              <dt className="truncate text-sm text-ink-soft">{stat.label}</dt>
              <dd>
                <p className="mt-1 truncate text-base font-semibold text-ink tabular-nums" title={String(stat.value)}>{stat.value}</p>
                <p className="mt-0.5 truncate text-xs text-ink-soft">{stat.detail}</p>
              </dd>
            </div>
          ))}
        </dl>
      )}

      {/* Main Chart Section */}
      {!hasProductActivity ? (
        <div className="rounded-control bg-canvas p-8 text-center">
          <p className="text-base font-semibold text-gray-800">No product activity found.</p>
          <p className="text-xs font-medium text-ink-faint mt-1">
            None of the leads match active product assignments under the currently selected dashboard filters.
          </p>
        </div>
      ) : (
        <div>
          <div className="divide-y divide-line">
            {products.map((prod) => {
              const widthPct = Math.max(Math.round((prod.totalRevenue / maxRevenue) * 100), 4);
              return (
                <div
                  key={prod.id}
                  onClick={() => setSelectedProduct(prod)}
                  className="group -mx-2 cursor-pointer rounded-control px-2 py-4 transition-colors hover:bg-canvas"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-ink">
                          {prod.name}
                        </span>
                        {prod.code && (
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-ink-soft">
                            {prod.code}
                          </span>
                        )}
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full text-ink-soft">
                          {prod.leadCount} Leads ({prod.quantitySold} Qty)
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-sm font-medium text-ink tabular-nums">
                      <div>
                        <span className="block text-xs font-normal text-ink-faint">Conv Rate</span>
                        <span className="text-emerald-700">{prod.conversionRate}%</span>
                      </div>
                      <div>
                        <span className="block text-xs font-normal text-ink-faint">Avg Deal</span>
                        <span>{formatCurrency(prod.averageDealSize)}</span>
                      </div>
                      <div className="text-right">
                        <span className="block text-xs font-normal text-ink-faint">Total Revenue</span>
                        <span className="text-sm font-semibold text-ink">
                          {formatCurrency(prod.totalRevenue)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Horizontal Bar Chart Representation */}
                  <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden relative flex">
                    <div
                      className="h-full bg-emerald-700 rounded-full"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>

                  <div className="mt-2 flex items-center justify-between text-xs text-ink-soft tabular-nums">
                    <div className="flex items-center gap-3">
                      <span>Closed: <strong className="text-emerald-700">{formatCurrency(prod.closedRevenue)}</strong></span>
                      <span>Expected: <strong className="text-ink">{formatCurrency(prod.expectedRevenue)}</strong></span>
                    </div>
                    <span className="text-emerald-700 text-xs font-medium group-hover:underline flex items-center gap-1">
                      View details <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive Product Side Panel / Slide-Over Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 transition-opacity animate-in fade-in duration-200">
          <div className="w-full max-w-2xl bg-white h-full shadow-float overflow-y-auto flex flex-col animate-in slide-in-from-right duration-300">
            {/* Header */}
            <div className="sticky top-0 z-10 bg-white border-b border-line p-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-surface bg-accent-soft text-emerald-700 flex items-center justify-center font-semibold text-lg">
                  {selectedProduct.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-ink">{selectedProduct.name}</h3>
                  <p className="text-xs font-semibold text-ink-faint">
                    Unit Price: {formatCurrency(selectedProduct.unitPrice)}
                    {selectedProduct.code ? ` • Code: ${selectedProduct.code}` : ''}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedProduct(null)}
                className="rounded-full p-2 text-ink-faint hover:bg-accent-faint hover:text-gray-700 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6 flex-1">
              {/* Product Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-surface bg-gray-50 p-4 border border-line">
                  <span className="text-xs font-medium text-ink-faint">Total Revenue</span>
                  <p className="mt-1 text-xl font-semibold text-ink">{formatCurrency(selectedProduct.totalRevenue)}</p>
                </div>
                <div className="rounded-surface bg-accent-faint p-4 border border-emerald-100">
                  <span className="text-xs font-medium text-emerald-700">Closed Revenue</span>
                  <p className="mt-1 text-xl font-semibold text-emerald-900">{formatCurrency(selectedProduct.closedRevenue)}</p>
                </div>
                <div className="rounded-surface bg-gray-50 p-4 border border-line">
                  <span className="text-xs font-medium text-ink">Expected Revenue</span>
                  <p className="mt-1 text-xl font-semibold text-ink">{formatCurrency(selectedProduct.expectedRevenue)}</p>
                </div>
                <div className="rounded-surface bg-gray-50 p-4 border border-line">
                  <span className="text-xs font-medium text-ink-faint">Leads / Qty</span>
                  <p className="mt-1 text-xl font-semibold text-ink">
                    {selectedProduct.leadCount} / {selectedProduct.quantitySold}
                  </p>
                </div>
                <div className="rounded-surface bg-gray-50 p-4 border border-line">
                  <span className="text-xs font-medium text-ink-faint">Conversion Rate</span>
                  <p className="mt-1 text-xl font-semibold text-emerald-700">{selectedProduct.conversionRate}%</p>
                </div>
                <div className="rounded-surface bg-gray-50 p-4 border border-line">
                  <span className="text-xs font-medium text-ink-faint">Avg Deal Size</span>
                  <p className="mt-1 text-xl font-semibold text-ink">{formatCurrency(selectedProduct.averageDealSize)}</p>
                </div>
              </div>

              {/* Pipeline Distribution */}
              <div>
                <h4 className="text-xs font-semibold text-ink-faint mb-3 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-700" /> Pipeline Distribution
                </h4>
                {selectedProduct.pipelineDistribution.length === 0 ? (
                  <p className="text-xs font-semibold text-ink-faint">No stage data available.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {selectedProduct.pipelineDistribution.map((stg) => (
                      <div
                        key={stg.id}
                        className="rounded-surface border px-3.5 py-2 text-xs font-medium flex items-center gap-2"
                        style={{ borderColor: `${stg.color}30`, backgroundColor: `${stg.color}10` }}
                      >
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: stg.color }} />
                        <span className="text-ink">{stg.name}</span>
                        <span className="px-1.5 py-0.5 rounded-full bg-white text-gray-800 text-xs">
                          {stg.count} ({formatCurrency(stg.revenue)})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Top Assigned Users */}
              <div>
                <h4 className="text-xs font-semibold text-ink-faint mb-3 flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-700" /> Top Assigned Users
                </h4>
                {selectedProduct.topAssignedUsers.length === 0 ? (
                  <p className="text-xs font-semibold text-ink-faint">No assigned user data available.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedProduct.topAssignedUsers.map((usr) => (
                      <div key={usr.id} className="rounded-control border border-line bg-gray-50/50 p-3 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2.5">
                          <div className="h-7 w-7 rounded-full bg-accent-soft text-emerald-700 flex items-center justify-center font-medium text-xs">
                            <User className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-medium text-ink">{usr.name}</p>
                            <p className="text-xs font-semibold text-ink-faint">{usr.leadCount} Leads</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-ink">{formatCurrency(usr.productRevenue)}</p>
                          <p className="text-xs font-semibold text-emerald-700">Closed: {formatCurrency(usr.closedRevenue)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Leads */}
              <div>
                <h4 className="text-xs font-semibold text-ink-faint mb-3 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-700" /> Recent Leads using {selectedProduct.name}
                </h4>
                {selectedProduct.recentLeads.length === 0 ? (
                  <p className="text-xs font-semibold text-ink-faint">No recent leads found.</p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {selectedProduct.recentLeads.map((ld) => (
                      <div
                        key={ld.id}
                        onClick={() => setActiveLead({ id: ld.id, name: ld.name })}
                        className="rounded-control border border-line bg-white p-3 hover:border-emerald-300 hover:bg-canvas cursor-pointer transition-colors flex items-center justify-between text-xs group"
                      >
                        <div>
                          <p className="font-medium text-ink  flex items-center gap-1.5">
                            {ld.name}
                            <ArrowUpRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </p>
                          <p className="text-xs text-ink-faint mt-0.5">
                            {ld.companyName ? `${ld.companyName} • ` : ''}Assigned: {ld.assignedUser}
                          </p>
                        </div>

                        <div className="text-right">
                          <span
                            className="inline-block px-2 py-0.5 rounded-full text-xs font-medium text-white mb-1"
                            style={{ backgroundColor: ld.stageColor }}
                          >
                            {ld.stageName}
                          </span>
                          <p className="font-semibold text-ink">{formatCurrency(ld.amount)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lead Detail Drawer for Clicked Recent Lead */}
      <LeadViewDrawer
        isOpen={!!activeLead}
        lead={activeLead as any}
        onClose={() => setActiveLead(null)}
      />
    </div>
  );
}
