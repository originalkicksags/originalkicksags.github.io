import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Plus, Wallet } from 'lucide-react';
import type {
  AppSection,
  Customer,
  DashboardPeriod,
  Payment,
  Sale,
} from '../types/store';
import {
  buildCategoryBreakdown,
  buildRecentActivity,
  buildSalesTrendSeries,
  computeDashboardMetrics,
  formatCurrency,
  formatShortDate,
  getCustomerCreditStatus,
} from '../utils/ledger';

interface DashboardViewProps {
  sales: Sale[];
  payments: Payment[];
  customers: Customer[];
  period: DashboardPeriod;
  onPeriodChange: (period: DashboardPeriod) => void;
  onNavigate: (section: AppSection) => void;
  onOpenNewSale: () => void;
  onOpenPaymentForCustomer: (customerId: string) => void;
  onOpenCustomerStatement: (customerId: string) => void;
  onLoadSampleData?: () => void;
  isSeeding?: boolean;
}

const PERIOD_OPTIONS: { id: DashboardPeriod; label: string }[] = [
  { id: '7d', label: '7 días' },
  { id: '30d', label: '30 días' },
  { id: 'all', label: 'Todo' },
];

const PERIOD_CAPTION: Record<DashboardPeriod, string> = {
  '7d': 'Últimos 7 días',
  '30d': 'Últimos 30 días',
  all: 'Histórico total',
};

const CATEGORY_BAR_COLORS: Record<string, string> = {
  tenis: 'bg-slate-900',
  ropa: 'bg-blue-700',
  accesorios: 'bg-slate-400',
};

export function DashboardView({
  sales,
  payments,
  customers,
  period,
  onPeriodChange,
  onNavigate,
  onOpenNewSale,
  onOpenPaymentForCustomer,
  onOpenCustomerStatement,
  onLoadSampleData,
  isSeeding,
}: DashboardViewProps) {
  const metrics = useMemo(
    () => computeDashboardMetrics(sales, payments, customers, period),
    [sales, payments, customers, period],
  );

  const trendData = useMemo(
    () => buildSalesTrendSeries(sales, period),
    [sales, period],
  );

  const categoryBreakdown = useMemo(
    () => buildCategoryBreakdown(sales, period),
    [sales, period],
  );

  const topDebtors = useMemo(
    () =>
      [...customers]
        .filter((c) => c.currentBalance > 0)
        .sort((a, b) => b.currentBalance - a.currentBalance)
        .slice(0, 5),
    [customers],
  );

  const recentActivity = useMemo(
    () => buildRecentActivity(sales, payments, 7),
    [sales, payments],
  );

  const isEmpty = sales.length === 0 && customers.length === 0 && payments.length === 0;

  if (isEmpty) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto mt-8 space-y-4">
        <h2 className="font-display text-xl font-semibold text-slate-900">
          Tu panel de ventas está listo
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Registra tu primera venta de tenis, ropa o accesorios, o carga un paquete de datos de ejemplo para explorar el control de clientes y crédito directo.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenNewSale}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Registrar primera venta
          </button>
          {onLoadSampleData && (
            <button
              type="button"
              disabled={isSeeding}
              onClick={onLoadSampleData}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              {isSeeding ? 'Cargando datos...' : 'Cargar datos de ejemplo'}
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toolbar: Period Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Resumen operativo
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {PERIOD_CAPTION[period]} · Crédito directo y flujo de caja
          </p>
        </div>

        <div
          role="group"
          aria-label="Periodo de análisis"
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
        >
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onPeriodChange(opt.id)}
              aria-pressed={period === opt.id}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                period === opt.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Unified 4-column KPI Strip (Single elevation, hairline dividers) */}
      <section
        aria-label="Indicadores principales de ventas y crédito"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Ventas totales</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 tracking-tight">
            {formatCurrency(metrics.totalSales)}
          </p>
          <p className="text-xs text-slate-500">
            <span className="font-mono tabular-nums text-slate-700">{metrics.salesCount}</span>{' '}
            {metrics.salesCount === 1 ? 'venta registrada' : 'ventas registradas'}
          </p>
        </div>

        <div className="p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Ingreso cobrado</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-emerald-700 tracking-tight">
            {formatCurrency(metrics.totalInflow)}
          </p>
          <p className="text-xs text-slate-500 whitespace-nowrap truncate">
            Contado <span className="font-mono tabular-nums text-slate-700">{formatCurrency(metrics.cashCollected)}</span> · Abonos{' '}
            <span className="font-mono tabular-nums text-slate-700">{formatCurrency(metrics.paymentsCollected)}</span>
          </p>
        </div>

        <div className="p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Saldo por cobrar</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-amber-700 tracking-tight">
            {formatCurrency(metrics.totalOutstandingBalance)}
          </p>
          <p className="text-xs text-slate-500">
            <span className="font-mono tabular-nums text-slate-700">{metrics.debtorCount}</span>{' '}
            {metrics.debtorCount === 1 ? 'cliente con saldo activo' : 'clientes con saldo activo'}
          </p>
        </div>

        <div className="p-5 space-y-1.5">
          <p className="text-xs font-medium text-slate-500">Ticket promedio</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 tracking-tight">
            {formatCurrency(metrics.averageTicket)}
          </p>
          <p className="text-xs text-slate-500">
            <span className="font-mono tabular-nums text-slate-700">
              {metrics.creditSharePercent}%
            </span>{' '}
            colocado a crédito ·{' '}
            <span className="font-mono tabular-nums text-slate-700">
              {metrics.recoveryRatePercent}%
            </span>{' '}
            recuperado
          </p>
        </div>
      </section>

      {/* Charts Row: Sales Trend + Category Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Tendencia de ventas: Contado vs Crédito
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Desglose diario de ingresos inmediatos y monto financiado
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-900 inline-block" aria-hidden="true" />
                Contado / Enganche
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" aria-hidden="true" />
                Crédito directo
              </span>
            </div>
          </div>

          <div className="h-64 min-h-[256px] w-full min-w-0 xl:flex-1">
            {trendData.length === 0 ? (
              <div className="h-full min-h-[256px] flex items-center justify-center text-sm text-slate-500">
                No hay ventas en este periodo.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minHeight={256}>
                <BarChart data={trendData} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="label"
                    interval="preserveStartEnd"
                    minTickGap={16}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => (v >= 1000 ? `$${(v / 1000).toFixed(1)}k` : `$${v}`)}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      formatCurrency(Number(value ?? 0)),
                      name === 'contado' ? 'Contado / Enganche' : 'Crédito directo',
                    ]}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #CBD5E1',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="contado" stackId="a" fill="#0F172A" radius={[0, 0, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="credito" stackId="a" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Ventas por categoría
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 mb-6">
              Participación de Tenis, Ropa y Accesorios en el periodo
            </p>

            <div className="space-y-5">
              {categoryBreakdown.map((cat) => (
                <div key={cat.category} className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span className="text-sm font-medium text-slate-900">{cat.label}</span>
                      <span className="text-xs text-slate-500">
                        {cat.units} {cat.units === 1 ? 'pza' : 'pzas'} · {cat.count}{' '}
                        {cat.count === 1 ? 'venta' : 'ventas'}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                        {formatCurrency(cat.totalSales)}
                      </span>
                      <span className="font-mono tabular-nums text-xs text-slate-500 ml-2">
                        {cat.sharePercent}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${CATEGORY_BAR_COLORS[cat.category] ?? 'bg-slate-700'}`}
                      style={{ width: `${Math.max(cat.sharePercent, cat.totalSales > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-5 mt-6 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>Crédito emitido en periodo</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {formatCurrency(metrics.creditIssued)}
            </span>
          </div>
        </section>
      </div>

      {/* Bottom Operational Split: Top Debtors + Recent Movements */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Top Debtors */}
        <section className="xl:col-span-6">
          {/* Mobile & Tablet Header + Standalone Cards */}
          <div className="xl:hidden space-y-3">
            <div className="flex items-center justify-between gap-3 px-0.5">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Saldos pendientes prioritarios
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Clientes con mayor adeudo en crédito directo
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('clientes')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                Ver todos
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {topDebtors.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-sm text-slate-500">
                Todos tus clientes están al corriente con saldo en $0.00.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
                {topDebtors.map((customer) => {
                  const health = getCustomerCreditStatus(customer);
                  return (
                    <article
                      key={customer.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => onOpenCustomerStatement(customer.id)}
                            className="text-sm font-semibold text-slate-900 hover:text-blue-700 text-left cursor-pointer"
                          >
                            {customer.name}
                          </button>
                          <p className="text-xs text-slate-500 mt-0.5">
                            <span className="font-mono tabular-nums">
                              Límite {formatCurrency(customer.creditLimit)}
                            </span>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span
                              className={
                                health.status === 'limite-excedido'
                                  ? 'text-red-700 font-medium'
                                  : 'text-slate-500'
                              }
                            >
                              {health.paidPercent}% pagado
                            </span>
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-base font-semibold text-amber-800 shrink-0">
                          {formatCurrency(customer.currentBalance)}
                        </span>
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenCustomerStatement(customer.id)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                        >
                          Estado
                        </button>
                        <button
                          type="button"
                          aria-label={`Registrar abono para ${customer.name}`}
                          onClick={() => onOpenPaymentForCustomer(customer.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                          Abonar
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Desktop Divided List Panel */}
          <div className="hidden xl:flex bg-white border border-slate-200 rounded-xl overflow-hidden flex-col h-full">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Saldos pendientes prioritarios
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Clientes con mayor adeudo en crédito directo
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('clientes')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                Ver todos
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {topDebtors.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Todos tus clientes están al corriente con saldo en $0.00.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {topDebtors.map((customer) => {
                  const health = getCustomerCreditStatus(customer);
                  return (
                    <div
                      key={customer.id}
                      className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenCustomerStatement(customer.id)}
                            className="text-sm font-medium text-slate-900 hover:text-blue-700 truncate text-left cursor-pointer"
                          >
                            {customer.name}
                          </button>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                          <span className="font-mono tabular-nums">
                            Límite {formatCurrency(customer.creditLimit)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              health.status === 'limite-excedido'
                                ? 'text-red-700 font-medium'
                                : 'text-slate-500'
                            }
                          >
                            {health.paidPercent}% pagado
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono tabular-nums text-sm font-semibold text-amber-800">
                          {formatCurrency(customer.currentBalance)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Registrar abono para ${customer.name}`}
                          onClick={() => onOpenPaymentForCustomer(customer.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                          Abonar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Recent Activity Feed */}
        <section className="xl:col-span-6">
          {/* Mobile & Tablet Header + Standalone Cards */}
          <div className="xl:hidden space-y-3">
            <div className="flex items-center justify-between gap-3 px-0.5">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Movimientos recientes
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Últimas ventas y abonos registrados en caja
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('ventas')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                Ver historial
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {recentActivity.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-sm text-slate-500">
                Aún no hay movimientos registrados.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
                {recentActivity.map((item) => (
                  <article
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 leading-snug">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        <span>{item.customerName}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{item.subtitle}</span>
                      </p>
                      <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                        {formatShortDate(item.date)}
                      </p>
                    </div>

                    <p
                      className={`font-mono tabular-nums text-sm font-semibold shrink-0 ${
                        item.kind === 'payment'
                          ? 'text-emerald-700'
                          : item.paymentType === 'credito'
                            ? 'text-amber-800'
                            : 'text-slate-900'
                      }`}
                    >
                      {item.kind === 'payment'
                        ? `+${formatCurrency(item.amount)}`
                        : formatCurrency(item.amount)}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Desktop Divided List Panel */}
          <div className="hidden xl:flex bg-white border border-slate-200 rounded-xl overflow-hidden flex-col h-full">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Movimientos recientes
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Últimas ventas y abonos registrados en caja
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('ventas')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                Ver historial
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {recentActivity.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Aún no hay movimientos registrados.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {recentActivity.map((item) => (
                  <div
                    key={item.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 truncate">{item.title}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        <span>{item.customerName}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{item.subtitle}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatShortDate(item.date)}</span>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono tabular-nums text-sm font-semibold ${
                          item.kind === 'payment'
                            ? 'text-emerald-700'
                            : item.paymentType === 'credito'
                              ? 'text-amber-800'
                              : 'text-slate-900'
                        }`}
                      >
                        {item.kind === 'payment'
                          ? `+${formatCurrency(item.amount)}`
                          : formatCurrency(item.amount)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
