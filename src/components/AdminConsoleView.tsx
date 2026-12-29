import React from 'react';
import {
  BarChart3,
  Box,
  Download,
  FileSpreadsheet,
  FileText,
  PackageCheck,
  Plus,
  Shield,
  X,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useLocale } from '../lib/i18n';
import { ARTWORK_KEYS, PRODUCT_CATEGORIES } from '../lib/catalogueMeta';
import {
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  SalesReportData,
  User,
} from '../types';

interface AdminConsoleViewProps {
  user: User | null;
  onOpenAuth: (mode?: 'login' | 'register' | 'admin') => void;
  onCatalogueUpdated: () => void;
  onOrdersUpdated: () => void;
}

type AdminTab = 'reports' | 'orders' | 'catalogue';

const STATUS_OPTIONS: OrderStatus[] = [
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
];

const CATEGORIES: ProductCategory[] = [...PRODUCT_CATEGORIES];
const ARTWORK_OPTIONS = [...ARTWORK_KEYS];

export const AdminConsoleView: React.FC<AdminConsoleViewProps> = ({
  user,
  onOpenAuth,
  onCatalogueUpdated,
  onOrdersUpdated,
}) => {
  const { t, money, categoryLabel, productName, productBrand, productSummary, statusLabel, paymentProviderLabel, date } = useLocale();
  const [tab, setTab] = React.useState<AdminTab>('reports');
  const [report, setReport] = React.useState<SalesReportData | null>(null);
  const [orders, setOrders] = React.useState<Order[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [busyMsg, setBusyMsg] = React.useState<string | null>(null);

  // Report Filters
  const [filterStatus, setFilterStatus] = React.useState('ALL');
  const [filterCategory, setFilterCategory] = React.useState('ALL');
  const [startDate, setStartDate] = React.useState('');
  const [endDate, setEndDate] = React.useState('');
  const [searchTerm, setSearchTerm] = React.useState('');

  // New Product Modal
  const [showAddProduct, setShowAddProduct] = React.useState(false);
  const [newName, setNewName] = React.useState('');
  const [newNameAm, setNewNameAm] = React.useState('');
  const [newBrand, setNewBrand] = React.useState('');
  const [newBrandAm, setNewBrandAm] = React.useState('');
  const [newCategory, setNewCategory] = React.useState<ProductCategory>('Coffee');
  const [newPrice, setNewPrice] = React.useState('15900');
  const [newStock, setNewStock] = React.useState('15');
  const [newArtwork, setNewArtwork] = React.useState('coffee');
  const [newSummary, setNewSummary] = React.useState('');
  const [newSummaryAm, setNewSummaryAm] = React.useState('');

  const isAdmin = user?.role === 'admin';

  const loadReports = React.useCallback(async () => {
    if (!isAdmin) return;
    setError(null);
    try {
      const data = await api.reports.sales({
        status: filterStatus,
        category: filterCategory,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        search: searchTerm || undefined,
      });
      setReport(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('networkError'));
    }
  }, [isAdmin, filterStatus, filterCategory, startDate, endDate, searchTerm, t]);

  const loadOrders = React.useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await api.orders.listAll();
      setOrders(res.orders);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('networkError'));
    }
  }, [isAdmin, t]);

  const loadProducts = React.useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await api.catalogue.list({ includeInactive: true });
      setProducts(res.products);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('networkError'));
    }
  }, [isAdmin, t]);

  React.useEffect(() => {
    if (!isAdmin) return;
    if (tab === 'reports') loadReports();
    if (tab === 'orders') loadOrders();
    if (tab === 'catalogue') loadProducts();
  }, [isAdmin, tab, loadReports, loadOrders, loadProducts]);

  const handleExportPdf = async () => {
    setBusyMsg(t('loadingPdf'));
    setError(null);
    try {
      await api.reports.downloadPdf({
        status: filterStatus,
        category: filterCategory,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        search: searchTerm || undefined,
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('networkError'));
    } finally {
      setBusyMsg(null);
    }
  };

  const handleExportExcel = async () => {
    setBusyMsg(t('loadingExcel'));
    setError(null);
    try {
      await api.reports.downloadExcel({
        status: filterStatus,
        category: filterCategory,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        search: searchTerm || undefined,
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('networkError'));
    } finally {
      setBusyMsg(null);
    }
  };

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setError(null);
    try {
      await api.orders.updateStatus(orderId, nextStatus);
      await loadOrders();
      await loadReports();
      onOrdersUpdated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('networkError'));
    }
  };

  const handleStockAdjust = async (product: Product, nextStock: number) => {
    if (nextStock < 0) return;
    try {
      await api.catalogue.update(product.id, { stock: nextStock });
      await loadProducts();
      onCatalogueUpdated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('networkError'));
    }
  };

  const handleToggleActive = async (product: Product) => {
    try {
      await api.catalogue.update(product.id, { isActive: !product.isActive });
      await loadProducts();
      onCatalogueUpdated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('networkError'));
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.catalogue.create({
        nameEn: newName,
        nameAm: newNameAm,
        brandEn: newBrand,
        brandAm: newBrandAm,
        category: newCategory,
        price: Number(newPrice),
        stock: Number(newStock),
        artworkKey: newArtwork,
        summaryEn: newSummary,
        summaryAm: newSummaryAm,
      });
      setShowAddProduct(false);
      setNewName('');
      setNewNameAm('');
      setNewBrand('');
      setNewBrandAm('');
      setNewSummary('');
      setNewSummaryAm('');
      await loadProducts();
      onCatalogueUpdated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('productCreateFailed'));
    }
  };

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <Shield className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-slate-900">{t('adminConsole')}</h1>
        <p className="text-sm text-slate-600 mt-2 mb-6">
          {user
            ? t('adminDeniedCustomer')
            : t('adminDeniedGuest')}
        </p>
        <button
          type="button"
          onClick={() => onOpenAuth('admin')}
          className="bg-[#075E54] hover:bg-[#128C7E] text-white text-sm font-semibold px-6 py-2.5 rounded-md cursor-pointer"
        >
          {t('openAdmin')}
        </button>
      </div>
    );
  }

  const maxDailyRev = Math.max(1, ...(report?.dailySales.map((d) => d.revenue) ?? [1]));
  const maxCatRev = Math.max(1, ...(report?.revenueByCategory.map((c) => c.revenue) ?? [1]));

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 xl:col-span-2 space-y-1">
          <div className="px-3 pb-3 mb-2 border-b border-slate-200">
            <div className="text-xs text-slate-500">{t('adminConsole')}</div>
            <div className="text-sm font-bold text-slate-900 truncate">{user.fullName}</div>
          </div>
          {(
            [
              { id: 'reports', label: t('salesReports'), icon: BarChart3 },
              { id: 'orders', label: t('fulfillment'), icon: PackageCheck },
              { id: 'catalogue', label: t('catalogueStock'), icon: Box },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#075E54] text-white'
                    : 'text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Content Viewport */}
        <div className="lg:col-span-9 xl:col-span-10 space-y-6 min-w-0">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-md px-4 py-3 text-sm">
              {error}
            </div>
          )}

          {/* TAB: SALES REPORTS */}
          {tab === 'reports' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">{t('salesReport')}</h1>
                  <p className="text-xs text-slate-500 mt-0.5">{t('salesReportBody')}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(busyMsg)}
                    onClick={handleExportPdf}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold bg-white border border-slate-300 text-slate-900 rounded-md hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                  >
                    <FileText className="w-3.5 h-3.5 text-red-600" />
                    <span>{t('exportPdf')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyMsg)}
                    onClick={handleExportExcel}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold bg-[#F59E0B] hover:bg-[#D97706] text-[#075E54] rounded-md cursor-pointer disabled:opacity-60"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{t('exportExcel')}</span>
                  </button>
                </div>
              </div>

              {busyMsg && (
                <div className="text-xs text-slate-600 flex items-center gap-1.5">
                  <Download className="w-3.5 h-3.5 animate-bounce" />
                  {busyMsg}
                </div>
              )}

              {/* Filter Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-white border border-slate-200 rounded-md p-4">
                <input
                  type="date"
                  aria-label={t('startDate')}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-9 px-2.5 text-xs border border-slate-300 rounded-md"
                />
                <input
                  type="date"
                  aria-label={t('endDate')}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-9 px-2.5 text-xs border border-slate-300 rounded-md"
                />
                <select
                  aria-label={t('allStatuses')}
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="h-9 px-2.5 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="ALL">{t('allStatuses')}</option>
                  {['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'PAYMENT_FAILED', 'CANCELLED'].map(
                    (s) => (
                      <option key={s} value={s}>
                        {statusLabel(s)}
                      </option>
                    ),
                  )}
                </select>
                <select
                  aria-label={t('allCategories')}
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="h-9 px-2.5 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="ALL">{t('allCategories')}</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {categoryLabel(c)}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t('searchOrderCustomer')}
                  className="h-9 px-3 text-xs border border-slate-300 rounded-md"
                />
              </div>

              {report && (
                <>
                  {/* KPI Summary Row */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      {
                        label: t('netRevenue'),
                        value: money(report.summary.totalRevenue),
                        sub: t('unitsSold', { count: report.summary.totalUnitsSold }),
                      },
                      {
                        label: t('paidOrders'),
                        value: `${report.summary.paidOrders}`,
                        sub: t('totalMatching', { count: report.summary.totalOrders }),
                      },
                      {
                        label: t('avgOrder'),
                        value: money(report.summary.averageOrderValue),
                        sub: t('acrossPaid'),
                      },
                      {
                        label: t('paySuccess'),
                        value: `${report.summary.paymentSuccessRate.toFixed(1)}%`,
                        sub: t('failedAttempts', { count: report.summary.failedOrders }),
                      },
                    ].map((kpi) => (
                      <div
                        key={kpi.label}
                        className="bg-white border border-slate-200 rounded-md p-4"
                      >
                        <div className="text-xs text-slate-500">{kpi.label}</div>
                        <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                          {kpi.value}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{kpi.sub}</div>
                      </div>
                    ))}
                  </div>

                  {/* Charts */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="bg-white border border-slate-200 rounded-md p-5">
                      <h2 className="text-sm font-bold text-slate-900 mb-4">{t('dailyRevenue')}</h2>
                      {report.dailySales.length === 0 ? (
                        <p className="text-xs text-slate-500 py-10 text-center">
                          {t('noPaidSales')}
                        </p>
                      ) : (
                        <div className="flex items-end gap-2.5 h-44 pt-4">
                          {report.dailySales.map((d) => {
                            const hPct = Math.max(8, (d.revenue / maxDailyRev) * 100);
                            return (
                              <div
                                key={d.date}
                                className="flex-1 flex flex-col items-center justify-end h-full gap-1.5"
                              >
                                <span className="text-[10px] font-mono text-slate-600 tabular-nums">
                                  {Math.round(d.revenue / 1000)}k
                                </span>
                                <div
                                  className="w-full max-w-[44px] bg-[#007185] rounded-t"
                                  style={{ height: `${hPct}%` }}
                                  title={`${date(d.date)}: ${money(d.revenue)} (${d.orders} ${t('orders')})`}
                                />
                                <span className="text-[10px] text-slate-500 tabular-nums">
                                  {d.date.slice(5)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="bg-white border border-slate-200 rounded-md p-5">
                      <h2 className="text-sm font-bold text-slate-900 mb-4">{t('revenueByCategory')}</h2>
                      {report.revenueByCategory.length === 0 ? (
                        <p className="text-xs text-slate-500 py-10 text-center">
                          {t('noCategorySales')}
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {report.revenueByCategory.map((c) => {
                            const wPct = Math.max(4, (c.revenue / maxCatRev) * 100);
                            return (
                              <div key={c.category} className="space-y-1">
                                <div className="flex justify-between text-xs tabular-nums">
                                  <span className="font-medium text-slate-800">
                                    {categoryLabel(c.category)}{' '}
                                    <span className="text-slate-400">({c.units} {t('units')})</span>
                                  </span>
                                  <span className="font-semibold text-slate-900">
                                    {money(c.revenue)}
                                  </span>
                                </div>
                                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-[#F59E0B]"
                                    style={{ width: `${wPct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Filtered Order Ledger */}
                  <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-200">
                      <h2 className="text-sm font-bold text-slate-900">{t('orderLedger')}</h2>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#F8FAFC] text-slate-600 border-b border-slate-200">
                          <tr>
                            <th className="px-4 py-2.5 font-semibold">{t('orderNumber')}</th>
                            <th className="px-4 py-2.5 font-semibold">{t('date')}</th>
                            <th className="px-4 py-2.5 font-semibold">{t('customer')}</th>
                            <th className="px-4 py-2.5 font-semibold">{t('status')}</th>
                            <th className="px-4 py-2.5 font-semibold">{t('provider')}</th>
                            <th className="px-4 py-2.5 font-semibold text-right">{t('total')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {report.orders.map((o) => (
                            <tr key={o.id} className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 font-mono font-medium text-slate-900">
                                {o.orderNumber}
                              </td>
                              <td className="px-4 py-2.5 text-slate-600 tabular-nums">
                                {date(o.createdAt)}
                              </td>
                              <td className="px-4 py-2.5 text-slate-800">{o.customerName}</td>
                              <td className="px-4 py-2.5 font-medium text-slate-700">{statusLabel(o.status)}</td>
                              <td className="px-4 py-2.5 text-slate-600">{paymentProviderLabel(o.paymentProvider)}</td>
                              <td className="px-4 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                                {money(o.total)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB: ORDER FULFILLMENT */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">{t('fulfillment')}</h1>
                <p className="text-xs text-slate-500 mt-0.5">{t('fulfillmentBody')}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F8FAFC] text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 font-semibold">{t('orderNumber')}</th>
                        <th className="px-4 py-3 font-semibold">{t('customer')}</th>
                        <th className="px-4 py-3 font-semibold">{t('items')}</th>
                        <th className="px-4 py-3 font-semibold">{t('currentStatus')}</th>
                        <th className="px-4 py-3 font-semibold text-right">{t('total')}</th>
                        <th className="px-4 py-3 font-semibold text-right">{t('updateStatus')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {orders.map((o) => {
                        const locked = o.status === 'DELIVERED' || o.status === 'CANCELLED';
                        return (
                          <tr key={o.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                              {o.orderNumber}
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-medium text-slate-900">{o.customerName}</div>
                              <div className="text-slate-500">{o.customerEmail}</div>
                            </td>
                            <td className="px-4 py-3 text-slate-700 tabular-nums">
                              {t('unitsSold', { count: o.items.reduce((acc, i) => acc + i.quantity, 0) })}
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-800">{statusLabel(o.status)}</td>
                            <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                              {money(o.total)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {locked ? (
                                <span className="text-slate-400">{t('closed')}</span>
                              ) : (
                                <select
                                  aria-label={t('changeOrderStatus', { id: o.orderNumber })}
                                  value={o.status}
                                  onChange={(e) =>
                                    handleStatusChange(o.id, e.target.value as OrderStatus)
                                  }
                                  className="h-8 px-2 text-xs bg-white border border-slate-300 rounded cursor-pointer"
                                >
                                  <option value={o.status}>{statusLabel(o.status)}</option>
                                  {STATUS_OPTIONS.filter((s) => s !== o.status).map((s) => (
                                    <option key={s} value={s}>
                                      {t('moveTo', { status: statusLabel(s) })}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB: CATALOGUE & STOCK */}
          {tab === 'catalogue' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">{t('catalogueStock')}</h1>
                  <p className="text-xs text-slate-500 mt-0.5">{t('catalogueBody')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddProduct(true)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold bg-[#F59E0B] hover:bg-[#D97706] text-[#075E54] rounded-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t('addProduct')}</span>
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F8FAFC] text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 font-semibold">SKU</th>
                        <th className="px-4 py-3 font-semibold">{t('product')}</th>
                        <th className="px-4 py-3 font-semibold">{t('category')}</th>
                        <th className="px-4 py-3 font-semibold text-right">{t('price')}</th>
                        <th className="px-4 py-3 font-semibold text-center">{t('stock')}</th>
                        <th className="px-4 py-3 font-semibold text-right">{t('visibility')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {products.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono text-slate-600">{p.sku}</td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{productName(p)}</div>
                            <div className="text-slate-500">{productBrand(p)}</div>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{categoryLabel(p.category)}</td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                            {money(p.price)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-center gap-2 tabular-nums">
                              <button
                                type="button"
                                onClick={() => handleStockAdjust(p, p.stock - 1)}
                                className="w-6 h-6 border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                              >
                                -
                              </button>
                              <span
                                className={`w-8 text-center font-semibold ${
                                  p.stock <= 5 ? 'text-amber-700' : 'text-slate-900'
                                }`}
                              >
                                {p.stock}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleStockAdjust(p, p.stock + 5)}
                                className="w-6 h-6 border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                                title={t('stockAdded')}
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleActive(p)}
                              className={`text-xs font-semibold cursor-pointer hover:underline ${
                                p.isActive ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              {p.isActive ? t('active') : t('archived')}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add Product Modal */}
      {showAddProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setShowAddProduct(false)}
        >
          <form
            onSubmit={handleCreateProduct}
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-lg rounded-lg border border-slate-200 shadow-xl overflow-hidden"
          >
            <div className="bg-[#075E54] text-white px-5 py-3.5 flex items-center justify-between">
              <h2 className="text-sm font-bold">{t('addCatalogueProduct')}</h2>
              <button
                type="button"
                onClick={() => setShowAddProduct(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('nameEnLabel')}</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('nameAmLabel')}</label>
                <input
                  type="text"
                  required
                  value={newNameAm}
                  onChange={(e) => setNewNameAm(e.target.value)}
                  className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t('brandLabel')}</label>
                  <input
                    type="text"
                    required
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                    className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t('brandAmLabel')}</label>
                  <input
                    type="text"
                    required
                    value={newBrandAm}
                    onChange={(e) => setNewBrandAm(e.target.value)}
                    className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t('categoryLabel')}</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as ProductCategory)}
                    className="w-full h-9 px-2.5 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {categoryLabel(c)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t('price')} (ብር)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t('stock')}</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="w-full h-9 px-3 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">{t('artwork')}</label>
                  <select
                    value={newArtwork}
                    onChange={(e) => setNewArtwork(e.target.value)}
                    className="w-full h-9 px-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {ARTWORK_OPTIONS.map((a) => (
                      <option key={a} value={a}>
                        {t(`art${a[0].toUpperCase()}${a.slice(1)}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('summaryEnLabel')}</label>
                <textarea
                  rows={2}
                  required
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  className="w-full p-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">{t('summaryAmLabel')}</label>
                <textarea
                  rows={2}
                  required
                  value={newSummaryAm}
                  onChange={(e) => setNewSummaryAm(e.target.value)}
                  className="w-full p-2.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddProduct(false)}
                  className="h-9 px-4 text-xs font-medium border border-slate-300 rounded-md cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 text-xs font-semibold bg-[#F59E0B] hover:bg-[#D97706] text-[#075E54] rounded-md cursor-pointer"
                >
                  {t('saveProduct')}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
