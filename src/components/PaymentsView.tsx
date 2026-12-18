import { useMemo, useState } from 'react';
import { Pencil, Search, Trash2, Wallet } from 'lucide-react';
import type { Customer, Payment, PaymentMethod } from '../types/store';
import {
  PAYMENT_METHOD_LABELS,
  formatCurrency,
  formatFullDate,
} from '../utils/ledger';

interface PaymentsViewProps {
  payments: Payment[];
  customers: Customer[];
  onOpenNewPayment: () => void;
  onEditPayment: (payment: Payment) => void;
  onDeletePayment: (payment: Payment) => void;
}

export function PaymentsView({
  payments,
  customers,
  onOpenNewPayment,
  onEditPayment,
  onDeletePayment,
}: PaymentsViewProps) {
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const hasDebtors = useMemo(
    () => customers.some((c) => c.currentBalance > 0),
    [customers],
  );

  const summary = useMemo(() => {
    const totalCollected = payments.reduce((acc, p) => acc + p.amount, 0);
    const totalPending = customers.reduce((acc, c) => acc + c.currentBalance, 0);
    return { totalCollected, totalPending, count: payments.length };
  }, [payments, customers]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...payments]
      .filter((p) => {
        if (methodFilter !== 'all' && p.method !== methodFilter) return false;
        if (q) {
          const matchClient = p.customerName.toLowerCase().includes(q);
          const matchNote = p.note.toLowerCase().includes(q);
          if (!matchClient && !matchNote) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (b.paymentDate !== a.paymentDate) return b.paymentDate.localeCompare(a.paymentDate);
        return b.createdAtMs - a.createdAtMs;
      });
  }, [payments, search, methodFilter]);

  return (
    <div className="space-y-6">
      {/* Credit Recovery Summary */}
      <section className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Abonos cobrados</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-emerald-700 mt-1">
            {formatCurrency(summary.totalCollected)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            <span className="font-mono tabular-nums text-slate-700">{summary.count}</span>{' '}
            {summary.count === 1 ? 'abono registrado' : 'abonos registrados'}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Saldo pendiente por cobrar</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-amber-700 mt-1">
            {formatCurrency(summary.totalPending)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Total activo en cuentas de clientes</p>
        </div>
        <div className="p-5 flex flex-col justify-between gap-3 xl:flex-row xl:items-center">
          <div>
            <p className="text-xs font-medium text-slate-500">Cobro rápido</p>
            <p className="text-xs text-slate-600 mt-1">
              Descuenta abonos en efectivo, tarjeta o transferencia.
            </p>
          </div>
          <button
            type="button"
            disabled={!hasDebtors}
            onClick={onOpenNewPayment}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start xl:self-auto disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
            Registrar abono
          </button>
        </div>
      </section>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar abono por cliente o referencia..."
            aria-label="Buscar abono por cliente o referencia"
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600 transition-colors"
          />
        </div>

        <div
          role="group"
          aria-label="Filtrar por método de pago"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {(['all', 'efectivo', 'transferencia', 'tarjeta'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethodFilter(m)}
              aria-pressed={methodFilter === m}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                methodFilter === m
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {m === 'all' ? 'Todos' : PAYMENT_METHOD_LABELS[m]}
            </button>
          ))}
        </div>
      </div>

      {/* Payments Records: Cards on Mobile, Table on Desktop */}
      {filteredPayments.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900">
            {payments.length === 0
              ? 'Aún no hay abonos registrados'
              : 'No hay abonos que coincidan con la búsqueda'}
          </p>
          <p className="text-xs text-slate-500">
            Cuando un cliente abone a su saldo de crédito directo, el movimiento aparecerá aquí.
          </p>
        </section>
      ) : (
        <>
          {/* Mobile & Tablet Cards */}
          <div className="xl:hidden grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
            {filteredPayments.map((payment) => (
              <article
                key={payment.id}
                className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 leading-snug">
                      {payment.customerName}
                    </p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      {formatFullDate(payment.paymentDate)}
                    </p>
                  </div>
                  <p className="font-mono tabular-nums text-base font-semibold text-emerald-700 shrink-0">
                    +{formatCurrency(payment.amount)}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-2.5 border-t border-slate-100">
                  <div>
                    <p className="text-slate-500">Método</p>
                    <p className="font-medium text-slate-800 mt-0.5">
                      {PAYMENT_METHOD_LABELS[payment.method]}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Saldo tras abono</p>
                    <p className="font-mono tabular-nums font-medium text-slate-800 mt-0.5">
                      {formatCurrency(payment.balanceAfter)}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-slate-500">Nota / Referencia</p>
                    <p className="text-slate-700 mt-0.5">
                      {payment.note || <span className="text-slate-400">Sin nota</span>}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-label={`Editar abono de ${payment.customerName}`}
                    onClick={() => onEditPayment(payment)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    Editar
                  </button>

                  {confirmDeleteId === payment.id ? (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeletePayment(payment);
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
                      aria-label={`Eliminar abono de ${payment.customerName}`}
                      onClick={() => setConfirmDeleteId(payment.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Eliminar
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>

          {/* Desktop Table */}
          <section className="hidden xl:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4 whitespace-nowrap">Fecha</th>
                    <th className="py-3 px-4 whitespace-nowrap">Cliente</th>
                    <th className="py-3 px-4 whitespace-nowrap">Método</th>
                    <th className="py-3 px-4">Nota / Referencia</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Monto abonado</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Saldo tras abono</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredPayments.map((payment) => (
                    <tr key={payment.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatFullDate(payment.paymentDate)}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {payment.customerName}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {PAYMENT_METHOD_LABELS[payment.method]}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 min-w-[180px]">
                        {payment.note || <span className="text-slate-400">Sin nota</span>}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700 whitespace-nowrap">
                        +{formatCurrency(payment.amount)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCurrency(payment.balanceAfter)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === payment.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onDeletePayment(payment);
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
                              aria-label={`Editar abono de ${payment.customerName}`}
                              title="Editar abono"
                              onClick={() => onEditPayment(payment)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Eliminar abono de ${payment.customerName}`}
                              onClick={() => setConfirmDeleteId(payment.id)}
                              className="p-1.5 text-slate-400 hover:text-red-700 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
