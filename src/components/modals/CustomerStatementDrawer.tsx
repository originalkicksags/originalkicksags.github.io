import { useMemo } from 'react';
import { FileDown, Pencil, Phone, Wallet, X } from 'lucide-react';
import type { Customer, Payment, Sale } from '../../types/store';
import {
  CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  buildCustomerStatement,
  buildCustomerWhatsAppUrl,
  formatCurrency,
  formatDiscountPercent,
  formatFullDate,
  getCustomerCreditStatus,
  getSaleItems,
  getSaleTotals,
} from '../../utils/ledger';

interface CustomerStatementDrawerProps {
  customer: Customer | null;
  sales: Sale[];
  payments: Payment[];
  onClose: () => void;
  onOpenPayment: (customerId: string) => void;
  onEditCustomer: (customer: Customer) => void;
  onEditSale?: (sale: Sale) => void;
  onEditPayment?: (payment: Payment) => void;
  onDownloadStatementPdf: (customer: Customer) => void;
  onDownloadSaleTicketPdf: (sale: Sale) => void;
}

export function CustomerStatementDrawer({
  customer,
  sales,
  payments,
  onClose,
  onOpenPayment,
  onEditCustomer,
  onEditSale,
  onEditPayment,
  onDownloadStatementPdf,
  onDownloadSaleTicketPdf,
}: CustomerStatementDrawerProps) {
  const entries = useMemo(
    () => (customer ? buildCustomerStatement(customer.id, sales, payments) : []),
    [customer, sales, payments],
  );

  const salesById = useMemo(() => {
    const map = new Map<string, Sale>();
    for (const s of sales) {
      map.set(s.id, s);
    }
    return map;
  }, [sales]);

  const paymentsById = useMemo(() => {
    const map = new Map<string, Payment>();
    for (const p of payments) {
      map.set(p.id, p);
    }
    return map;
  }, [payments]);

  if (!customer) return null;

  const health = getCustomerCreditStatus(customer);
  const whatsappUrl = buildCustomerWhatsAppUrl(customer, sales, payments);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="statement-drawer-title"
    >
      <div className="bg-white w-full max-w-lg h-full border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="statement-drawer-title"
              className="font-display text-lg font-semibold text-slate-900 truncate"
            >
              {customer.name}
            </h2>
            <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5 font-mono tabular-nums">
              <Phone className="w-3 h-3 text-slate-400" aria-hidden="true" />
              {customer.phone}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar estado de cuenta"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Summary & Actions */}
        <div className="p-6 border-b border-slate-200 space-y-4 bg-slate-50/50">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-slate-500">Saldo actual</p>
              <p
                className={`font-mono tabular-nums text-lg font-semibold mt-0.5 ${
                  customer.currentBalance > 0 ? 'text-amber-800' : 'text-emerald-700'
                }`}
              >
                {formatCurrency(customer.currentBalance)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Límite crédito</p>
              <p className="font-mono tabular-nums text-lg font-semibold text-slate-900 mt-0.5">
                {formatCurrency(customer.creditLimit)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Disponible</p>
              <p className="font-mono tabular-nums text-lg font-semibold text-slate-700 mt-0.5">
                {formatCurrency(health.availableCredit)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span
                className={`font-medium ${
                  health.status === 'al-corriente'
                    ? 'text-emerald-700'
                    : health.status === 'limite-excedido'
                      ? 'text-red-700'
                      : 'text-amber-700'
                }`}
              >
                {health.label}
              </span>
              <span className="font-mono tabular-nums text-slate-500">
                {health.paidPercent}% del saldo pagado
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  health.status === 'limite-excedido'
                    ? 'bg-red-600'
                    : health.status === 'con-saldo'
                      ? 'bg-amber-600'
                      : 'bg-emerald-600'
                }`}
                style={{ width: `${health.paidPercent}%` }}
              />
            </div>
          </div>

          {customer.notes && (
            <p className="text-xs text-slate-600 leading-relaxed">{customer.notes}</p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {customer.currentBalance > 0 && (
              <button
                type="button"
                onClick={() => onOpenPayment(customer.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                Registrar abono
              </button>
            )}
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap"
              >
                <svg
                  className="w-3.5 h-3.5 shrink-0"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12.03 2C6.5 2 2.02 6.48 2.02 12c0 1.77.46 3.5 1.34 5.02L2 22l5.12-1.34A9.94 9.94 0 0 0 12.03 22C17.55 22 22 17.52 22 12S17.55 2 12.03 2Zm0 18.18c-1.5 0-2.97-.4-4.26-1.16l-.3-.18-3.04.8.81-2.96-.2-.31A8.14 8.14 0 0 1 3.84 12c0-4.51 3.68-8.18 8.2-8.18 4.5 0 8.17 3.67 8.17 8.18 0 4.51-3.67 8.18-8.18 8.18Zm4.49-6.13c-.25-.12-1.46-.72-1.68-.8-.23-.08-.39-.12-.56.12-.16.25-.64.8-.78.97-.14.16-.29.19-.54.06-.25-.12-1.04-.38-1.98-1.22-.73-.65-1.23-1.46-1.37-1.7-.15-.25-.02-.38.1-.5.12-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.41-.56-.42h-.47c-.17 0-.44.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.01 2.57c.13.16 1.75 2.67 4.24 3.74.59.26 1.06.41 1.42.52.6.19 1.14.16 1.57.1.48-.07 1.46-.6 1.66-1.17.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29Z" />
                </svg>
                WhatsApp
              </a>
            )}
            <button
              type="button"
              onClick={() => onDownloadStatementPdf(customer)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              Estado PDF
            </button>
            <button
              type="button"
              onClick={() => onEditCustomer(customer)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              Editar perfil
            </button>
          </div>
        </div>

        {/* Chronological Account Statement */}
        <div className="flex-1 overflow-y-auto">
          <div className="px-6 py-3 border-b border-slate-200 bg-white sticky top-0">
            <h3 className="text-xs font-semibold text-slate-700">
              Historial de movimientos ({entries.length})
            </h3>
          </div>

          {entries.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Este cliente aún no tiene compras ni abonos registrados.
            </div>
          ) : (
            <>
              {/* Mobile & Tablet Cards */}
              <div className="xl:hidden grid grid-cols-1 gap-2.5 p-4 bg-[#F8F9FA]">
                {entries.map((entry) => {
                  const linkedSale =
                    entry.kind === 'sale'
                      ? (salesById.get(entry.id.replace(/^sale_/, '')) ?? null)
                      : null;
                  const linkedPayment =
                    entry.kind === 'payment'
                      ? (paymentsById.get(entry.id.replace(/^payment_/, '')) ?? null)
                      : null;
                  const saleItems = linkedSale ? getSaleItems(linkedSale) : [];
                  const saleTotals = linkedSale ? getSaleTotals(linkedSale) : null;
                  return (
                    <article
                      key={entry.id}
                      className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900 leading-snug">
                            {saleItems.length > 1
                              ? `Compra (${saleItems.length} artículos)`
                              : entry.concept}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            {entry.kind === 'payment'
                              ? `Abono ${PAYMENT_METHOD_LABELS[entry.method]}`
                              : `${
                                  saleItems.length > 1
                                    ? `${saleItems.length} artículos`
                                    : entry.category
                                      ? CATEGORY_LABELS[entry.category]
                                      : 'Venta'
                                } · ${
                                  entry.paymentType === 'credito' ? 'Crédito directo' : 'Contado'
                                }`}
                          </p>
                          <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                            {formatFullDate(entry.date)}
                          </p>
                          {linkedSale && (saleItems.length > 1 || saleTotals?.hasDiscount) && (
                            <ul className="mt-2 pt-2 border-t border-slate-100 space-y-1 text-xs">
                              {saleItems.map((item, idx) => (
                                <li
                                  key={`${linkedSale.id}_sm_${idx}`}
                                  className="flex items-baseline justify-between gap-2 text-slate-600"
                                >
                                  <span className="min-w-0 truncate">
                                    {item.quantity}× {item.concept}
                                    {item.discountEnabled && item.discountPercent > 0 && (
                                      <span className="ml-1 font-mono text-[11px] font-medium text-emerald-700">
                                        (-{formatDiscountPercent(item.discountPercent)})
                                      </span>
                                    )}
                                  </span>
                                  <span className="font-mono tabular-nums text-slate-800 shrink-0">
                                    {formatCurrency(item.lineTotal)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                          {entry.note && (
                            <p className="text-xs text-slate-500 mt-1.5 pt-1.5 border-t border-slate-100">
                              {entry.note}
                            </p>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          {entry.kind === 'payment' ? (
                            <p className="font-mono tabular-nums text-sm font-semibold text-emerald-700">
                              -{formatCurrency(entry.totalAmount)}
                            </p>
                          ) : entry.balanceDelta > 0 ? (
                            <>
                              <p className="font-mono tabular-nums text-sm font-semibold text-amber-800">
                                +{formatCurrency(entry.balanceDelta)}
                              </p>
                              <p className="font-mono tabular-nums text-[11px] text-slate-500 mt-0.5">
                                Total {formatCurrency(entry.totalAmount)}
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="font-mono tabular-nums text-sm font-semibold text-slate-700">
                                {formatCurrency(entry.totalAmount)}
                              </p>
                              <p className="text-[11px] text-emerald-700 mt-0.5">Pagado de contado</p>
                            </>
                          )}
                        </div>
                      </div>

                      {(linkedSale || (linkedPayment && onEditPayment)) && (
                        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-end gap-1.5">
                          {linkedSale && onEditSale && (
                            <button
                              type="button"
                              onClick={() => onEditSale(linkedSale)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              Editar venta
                            </button>
                          )}
                          {linkedPayment && onEditPayment && (
                            <button
                              type="button"
                              onClick={() => onEditPayment(linkedPayment)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              Editar abono
                            </button>
                          )}
                          {linkedSale && (
                            <button
                              type="button"
                              onClick={() => onDownloadSaleTicketPdf(linkedSale)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                            >
                              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                              Ticket PDF
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* Desktop Divided List */}
              <div className="hidden xl:block divide-y divide-slate-200">
                {entries.map((entry) => {
                  const linkedSale =
                    entry.kind === 'sale'
                      ? (salesById.get(entry.id.replace(/^sale_/, '')) ?? null)
                      : null;
                  const linkedPayment =
                    entry.kind === 'payment'
                      ? (paymentsById.get(entry.id.replace(/^payment_/, '')) ?? null)
                      : null;
                  const saleItems = linkedSale ? getSaleItems(linkedSale) : [];
                  const saleTotals = linkedSale ? getSaleTotals(linkedSale) : null;
                  return (
                    <div
                      key={entry.id}
                      className="px-6 py-4 flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900">
                          {saleItems.length > 1
                            ? `Compra (${saleItems.length} artículos)`
                            : entry.concept}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          <span className="font-mono tabular-nums">{formatFullDate(entry.date)}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>
                            {entry.kind === 'payment'
                              ? `Abono ${PAYMENT_METHOD_LABELS[entry.method]}`
                              : `${
                                  saleItems.length > 1
                                    ? `${saleItems.length} artículos`
                                    : entry.category
                                      ? CATEGORY_LABELS[entry.category]
                                      : 'Venta'
                                } · ${
                                  entry.paymentType === 'credito' ? 'Crédito directo' : 'Contado'
                                }`}
                          </span>
                        </p>
                        {linkedSale && (saleItems.length > 1 || saleTotals?.hasDiscount) && (
                          <ul className="mt-1.5 space-y-0.5 text-xs text-slate-600">
                            {saleItems.map((item, idx) => (
                              <li key={`${linkedSale.id}_sd_${idx}`}>
                                <span className="font-mono tabular-nums text-slate-500 mr-1">
                                  {item.quantity}×
                                </span>
                                <span>{item.concept}</span>
                                {item.discountEnabled && item.discountPercent > 0 && (
                                  <span className="ml-1.5 font-mono text-[11px] font-medium text-emerald-700">
                                    (-{formatDiscountPercent(item.discountPercent)} → {formatCurrency(item.finalUnitPrice)})
                                  </span>
                                )}
                                <span className="ml-1.5 font-mono tabular-nums text-slate-800">
                                  · {formatCurrency(item.lineTotal)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                        {entry.note && (
                          <p className="text-xs text-slate-500 mt-1">{entry.note}</p>
                        )}
                        {(linkedSale || (linkedPayment && onEditPayment)) && (
                          <div className="mt-2 flex flex-wrap items-center gap-3">
                            {linkedSale && (
                              <button
                                type="button"
                                onClick={() => onDownloadSaleTicketPdf(linkedSale)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                              >
                                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                                Descargar ticket PDF
                              </button>
                            )}
                            {linkedSale && onEditSale && (
                              <button
                                type="button"
                                onClick={() => onEditSale(linkedSale)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                Editar venta
                              </button>
                            )}
                            {linkedPayment && onEditPayment && (
                              <button
                                type="button"
                                onClick={() => onEditPayment(linkedPayment)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                Editar abono
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        {entry.kind === 'payment' ? (
                          <p className="font-mono tabular-nums text-sm font-semibold text-emerald-700">
                            -{formatCurrency(entry.totalAmount)}
                          </p>
                        ) : entry.balanceDelta > 0 ? (
                          <>
                            <p className="font-mono tabular-nums text-sm font-semibold text-amber-800">
                              +{formatCurrency(entry.balanceDelta)}
                            </p>
                            <p className="font-mono tabular-nums text-[11px] text-slate-500 mt-0.5">
                              Total {formatCurrency(entry.totalAmount)}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="font-mono tabular-nums text-sm font-semibold text-slate-700">
                              {formatCurrency(entry.totalAmount)}
                            </p>
                            <p className="text-[11px] text-emerald-700 mt-0.5">Pagado de contado</p>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
