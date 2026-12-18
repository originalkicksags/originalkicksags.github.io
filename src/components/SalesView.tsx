import { useMemo, useState } from 'react';
import { FileDown, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { PaymentType, ProductCategory, Sale } from '../types/store';
import {
  CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_TYPE_LABELS,
  formatCurrency,
  formatDiscountPercent,
  formatFullDate,
  getSaleItems,
  getSaleTotals,
} from '../utils/ledger';

interface SalesViewProps {
  sales: Sale[];
  onOpenNewSale: () => void;
  onEditSale: (sale: Sale) => void;
  onDeleteSale: (sale: Sale) => void;
  onDownloadTicket: (sale: Sale) => void;
}

export function SalesView({
  sales,
  onOpenNewSale,
  onEditSale,
  onDeleteSale,
  onDownloadTicket,
}: SalesViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | PaymentType>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...sales]
      .filter((s) => {
        const items = getSaleItems(s);
        if (
          categoryFilter !== 'all' &&
          !items.some((item) => item.category === categoryFilter)
        ) {
          return false;
        }
        if (typeFilter !== 'all' && s.paymentType !== typeFilter) return false;
        if (q) {
          const matchesConcept =
            s.concept.toLowerCase().includes(q) ||
            items.some((item) => item.concept.toLowerCase().includes(q));
          const matchesClient = s.customerName.toLowerCase().includes(q);
          if (!matchesConcept && !matchesClient) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (b.saleDate !== a.saleDate) return b.saleDate.localeCompare(a.saleDate);
        return b.createdAtMs - a.createdAtMs;
      });
  }, [sales, search, categoryFilter, typeFilter]);

  const filteredSummary = useMemo(() => {
    const total = filteredSales.reduce((acc, s) => acc + s.total, 0);
    const credit = filteredSales.reduce((acc, s) => acc + s.creditAmount, 0);
    return { total, credit, count: filteredSales.length };
  }, [filteredSales]);

  return (
    <div className="space-y-6">
      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar producto o cliente..."
            aria-label="Buscar ventas por producto o cliente"
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Category Segmented Filter */}
          <div
            role="group"
            aria-label="Filtrar por categoría"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {(['all', 'tenis', 'ropa', 'accesorios'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                aria-pressed={categoryFilter === cat}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'all' ? 'Todas' : CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          {/* Payment Type Filter */}
          <div
            role="group"
            aria-label="Filtrar por modalidad"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {(['all', 'contado', 'credito'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setTypeFilter(type)}
                aria-pressed={typeFilter === type}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  typeFilter === type
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {type === 'all' ? 'Todos' : type === 'contado' ? 'Contado' : 'Crédito'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Summary Line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 px-1">
        <span>
          Mostrando <strong className="font-mono tabular-nums text-slate-900">{filteredSummary.count}</strong>{' '}
          {filteredSummary.count === 1 ? 'venta' : 'ventas'}
        </span>
        <div className="flex items-center gap-4">
          <span>
            Total filtrado:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {formatCurrency(filteredSummary.total)}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            A crédito:{' '}
            <strong className="font-mono tabular-nums text-amber-800">
              {formatCurrency(filteredSummary.credit)}
            </strong>
          </span>
        </div>
      </div>

      {/* Sales Records: Cards on Mobile, Table on Desktop */}
      {filteredSales.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900">
            {sales.length === 0
              ? 'Aún no hay ventas registradas'
              : 'No se encontraron ventas con estos filtros'}
          </p>
          <p className="text-xs text-slate-500">
            {sales.length === 0
              ? 'Registra tu primera venta de contado o crédito directo.'
              : 'Prueba limpiando la búsqueda o cambiando la categoría seleccionada.'}
          </p>
          {sales.length === 0 && (
            <button
              type="button"
              onClick={onOpenNewSale}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Nueva venta
            </button>
          )}
        </section>
      ) : (
        <>
          {/* Mobile & Tablet Cards */}
          <div className="xl:hidden grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
            {filteredSales.map((sale) => {
              const items = getSaleItems(sale);
              const totals = getSaleTotals(sale);
              const isMultiItem = items.length > 1;
              return (
              <article
                key={sale.id}
                className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 leading-snug">
                      {isMultiItem ? `Venta de ${items.length} artículos` : items[0].concept}
                    </p>
                    {!isMultiItem && (
                      <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>{CATEGORY_LABELS[items[0].category]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {items[0].quantity} ×{' '}
                          {items[0].discountEnabled && items[0].discountPercent > 0 ? (
                            <>
                              <span className="line-through text-slate-400 mr-1">
                                {formatCurrency(items[0].unitPrice)}
                              </span>
                              <span className="text-emerald-700 font-medium">
                                {formatCurrency(items[0].finalUnitPrice)}
                              </span>
                            </>
                          ) : (
                            formatCurrency(items[0].unitPrice)
                          )}
                        </span>
                        {items[0].discountEnabled && items[0].discountPercent > 0 && (
                          <span className="font-mono tabular-nums font-semibold text-emerald-700">
                            (-{formatDiscountPercent(items[0].discountPercent)})
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums text-base font-semibold text-slate-900">
                      {formatCurrency(sale.total)}
                    </p>
                    {totals.hasDiscount && (
                      <p className="font-mono tabular-nums text-[11px] text-emerald-700">
                        Desc. -{formatCurrency(totals.discountTotal)}
                      </p>
                    )}
                  </div>
                </div>

                {isMultiItem && (
                  <ul className="space-y-1.5 pt-2 border-t border-slate-100 text-xs">
                    {items.map((item, idx) => (
                      <li key={`${sale.id}_m_${idx}`} className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-slate-800 leading-snug">
                            <span className="font-mono tabular-nums text-slate-500 mr-1">
                              {item.quantity}×
                            </span>
                            {item.concept}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {CATEGORY_LABELS[item.category]}
                            {item.discountEnabled && item.discountPercent > 0 ? (
                              <>
                                <span className="mx-1" aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums line-through text-slate-400 mr-1">
                                  {formatCurrency(item.unitPrice)}
                                </span>
                                <span className="font-mono tabular-nums text-emerald-700 font-medium">
                                  {formatCurrency(item.finalUnitPrice)} (-{formatDiscountPercent(item.discountPercent)})
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="mx-1" aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {formatCurrency(item.unitPrice)} c/u
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums font-medium text-slate-800 shrink-0">
                          {formatCurrency(item.lineTotal)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-2.5 border-t border-slate-100">
                  <div>
                    <p className="text-slate-500">Cliente</p>
                    <p className="font-medium text-slate-800 truncate mt-0.5">{sale.customerName}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Fecha</p>
                    <p className="font-mono tabular-nums text-slate-800 mt-0.5">
                      {formatFullDate(sale.saleDate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Modalidad</p>
                    <p className="mt-0.5">
                      <span
                        className={`font-medium ${
                          sale.paymentType === 'credito' ? 'text-amber-800' : 'text-emerald-700'
                        }`}
                      >
                        {PAYMENT_TYPE_LABELS[sale.paymentType]}
                      </span>
                      <span className="text-slate-400 mx-1" aria-hidden="true">·</span>
                      <span className="text-slate-600">
                        {PAYMENT_METHOD_LABELS[sale.paymentMethod]}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">
                      {sale.creditAmount > 0 ? 'Pagado / A crédito' : 'Pagado hoy'}
                    </p>
                    <p className="font-mono tabular-nums mt-0.5">
                      <span className="text-slate-800">{formatCurrency(sale.downPayment)}</span>
                      {sale.creditAmount > 0 && (
                        <>
                          <span className="text-slate-400 mx-1" aria-hidden="true">/</span>
                          <span className="text-amber-800 font-medium">
                            {formatCurrency(sale.creditAmount)}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Descargar ticket PDF de ${sale.concept}`}
                      onClick={() => onDownloadTicket(sale)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                      Ticket PDF
                    </button>
                    <button
                      type="button"
                      aria-label={`Editar venta ${sale.concept}`}
                      onClick={() => onEditSale(sale)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      Editar
                    </button>
                  </div>

                  {confirmDeleteId === sale.id ? (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteSale(sale);
                          setConfirmDeleteId(null);
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Eliminar venta ${sale.concept}`}
                      onClick={() => setConfirmDeleteId(sale.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Eliminar
                    </button>
                  )}
                </div>
              </article>
              );
            })}
          </div>

          {/* Desktop Table */}
          <section className="hidden xl:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4 whitespace-nowrap">Fecha</th>
                    <th className="py-3 px-4">Concepto y categoría</th>
                    <th className="py-3 px-4 whitespace-nowrap">Cliente</th>
                    <th className="py-3 px-4 whitespace-nowrap">Modalidad</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Pagado hoy</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">A crédito</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Total</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredSales.map((sale) => {
                    const items = getSaleItems(sale);
                    const totals = getSaleTotals(sale);
                    const isMultiItem = items.length > 1;
                    return (
                    <tr key={sale.id} className="hover:bg-slate-50/70 transition-colors align-top">
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatFullDate(sale.saleDate)}
                      </td>
                      <td className="py-3.5 px-4 min-w-[240px]">
                        {!isMultiItem ? (
                          <>
                            <p className="font-medium text-slate-900">{items[0].concept}</p>
                            <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-1.5">
                              <span>{CATEGORY_LABELS[items[0].category]}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {items[0].quantity} ×{' '}
                                {items[0].discountEnabled && items[0].discountPercent > 0 ? (
                                  <>
                                    <span className="line-through text-slate-400 mr-1">
                                      {formatCurrency(items[0].unitPrice)}
                                    </span>
                                    <span className="text-emerald-700 font-medium">
                                      {formatCurrency(items[0].finalUnitPrice)}
                                    </span>
                                  </>
                                ) : (
                                  formatCurrency(items[0].unitPrice)
                                )}
                              </span>
                              {items[0].discountEnabled && items[0].discountPercent > 0 && (
                                <span className="font-mono tabular-nums font-semibold text-emerald-700">
                                  (-{formatDiscountPercent(items[0].discountPercent)})
                                </span>
                              )}
                            </p>
                          </>
                        ) : (
                          <div className="space-y-1">
                            <p className="text-xs font-semibold text-slate-500">
                              {items.length} artículos
                            </p>
                            <ul className="space-y-1">
                              {items.map((item, idx) => (
                                <li key={`${sale.id}_d_${idx}`} className="text-xs leading-snug">
                                  <span className="font-medium text-slate-900">
                                    <span className="font-mono tabular-nums text-slate-500 mr-1">
                                      {item.quantity}×
                                    </span>
                                    {item.concept}
                                  </span>
                                  <span className="text-slate-400 mx-1" aria-hidden="true">·</span>
                                  <span className="text-slate-500">{CATEGORY_LABELS[item.category]}</span>
                                  {item.discountEnabled && item.discountPercent > 0 ? (
                                    <span className="ml-1.5 font-mono tabular-nums text-emerald-700 font-medium">
                                      {formatCurrency(item.finalUnitPrice)} (-{formatDiscountPercent(item.discountPercent)})
                                    </span>
                                  ) : (
                                    <span className="ml-1.5 font-mono tabular-nums text-slate-500">
                                      {formatCurrency(item.unitPrice)}
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                        {sale.customerName}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            sale.paymentType === 'credito' ? 'text-amber-800' : 'text-emerald-700'
                          }`}
                        >
                          {PAYMENT_TYPE_LABELS[sale.paymentType]}
                        </span>
                        <span className="text-xs text-slate-400 mx-1.5" aria-hidden="true">·</span>
                        <span className="text-xs text-slate-500">
                          {PAYMENT_METHOD_LABELS[sale.paymentMethod]}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCurrency(sale.downPayment)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        {sale.creditAmount > 0 ? (
                          <span className="text-amber-800 font-medium">
                            {formatCurrency(sale.creditAmount)}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <p className="font-semibold text-slate-900">{formatCurrency(sale.total)}</p>
                        {totals.hasDiscount && (
                          <p className="text-[11px] font-medium text-emerald-700 mt-0.5">
                            Desc. -{formatCurrency(totals.discountTotal)}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === sale.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteSale(sale);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Descargar ticket PDF de ${sale.concept}`}
                              title="Descargar ticket de venta PDF"
                              onClick={() => onDownloadTicket(sale)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <FileDown className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Editar venta ${sale.concept}`}
                              title="Editar venta"
                              onClick={() => onEditSale(sale)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Eliminar venta ${sale.concept}`}
                              onClick={() => setConfirmDeleteId(sale.id)}
                              className="p-1.5 text-slate-400 hover:text-red-700 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
