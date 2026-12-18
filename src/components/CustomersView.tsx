import { useMemo, useState } from 'react';
import { FileDown, FileText, Pencil, Search, UserPlus, Wallet } from 'lucide-react';
import type { Customer, Payment, Sale } from '../types/store';
import {
  buildCustomerWhatsAppUrl,
  formatCurrency,
  getCustomerCreditStatus,
} from '../utils/ledger';

interface CustomersViewProps {
  customers: Customer[];
  sales: Sale[];
  payments: Payment[];
  onOpenNewCustomer: () => void;
  onEditCustomer: (customer: Customer) => void;
  onOpenPayment: (customerId: string) => void;
  onOpenStatement: (customerId: string) => void;
  onDownloadStatementPdf: (customer: Customer) => void;
}

type BalanceFilter = 'all' | 'with-balance' | 'paid';

export function CustomersView({
  customers,
  sales,
  payments,
  onOpenNewCustomer,
  onEditCustomer,
  onOpenPayment,
  onOpenStatement,
  onDownloadStatementPdf,
}: CustomersViewProps) {
  const [search, setSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<BalanceFilter>('all');

  const totals = useMemo(() => {
    const totalBalance = customers.reduce((acc, c) => acc + c.currentBalance, 0);
    const totalLimit = customers.reduce((acc, c) => acc + c.creditLimit, 0);
    const withBalanceCount = customers.filter((c) => c.currentBalance > 0).length;
    return { totalBalance, totalLimit, withBalanceCount };
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...customers]
      .filter((c) => {
        if (balanceFilter === 'with-balance' && c.currentBalance <= 0) return false;
        if (balanceFilter === 'paid' && c.currentBalance > 0) return false;
        if (q) {
          const matchName = c.name.toLowerCase().includes(q);
          const matchPhone = c.phone.toLowerCase().includes(q);
          if (!matchName && !matchPhone) return false;
        }
        return true;
      })
      .sort((a, b) => b.currentBalance - a.currentBalance || a.name.localeCompare(b.name));
  }, [customers, search, balanceFilter]);

  return (
    <div className="space-y-6">
      {/* Portfolio Summary Strip */}
      <section className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total clientes registrados</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {customers.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            <span className="font-mono tabular-nums text-slate-700">{totals.withBalanceCount}</span>{' '}
            con saldo activo
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Cartera total por cobrar</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-amber-700 mt-1">
            {formatCurrency(totals.totalBalance)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Saldo vigente de crédito directo</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Línea de crédito asignada</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {formatCurrency(totals.totalLimit)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Disponible{' '}
            <span className="font-mono tabular-nums text-slate-700">
              {formatCurrency(Math.max(0, totals.totalLimit - totals.totalBalance))}
            </span>
          </p>
        </div>
      </section>

      {/* Search & Filter Toolbar */}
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
            placeholder="Buscar cliente por nombre o teléfono..."
            aria-label="Buscar cliente por nombre o teléfono"
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Filtrar clientes por saldo"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'with-balance', label: 'Con saldo pendiente' },
                { id: 'paid', label: 'Al corriente' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setBalanceFilter(opt.id)}
                aria-pressed={balanceFilter === opt.id}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  balanceFilter === opt.id
                    ? 'bg-white text-slate-900 border border-slate-200/90'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenNewCustomer}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
            Nuevo cliente
          </button>
        </div>
      </div>

      {/* Customers Records: Cards on Mobile, Table on Desktop */}
      {filteredCustomers.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900">
            {customers.length === 0
              ? 'Aún no tienes clientes registrados'
              : 'Ningún cliente coincide con el filtro actual'}
          </p>
          <p className="text-xs text-slate-500">
            {customers.length === 0
              ? 'Crea tu primer cliente para otorgar crédito directo y llevar control de sus abonos.'
              : 'Ajusta el texto de búsqueda o selecciona "Todos".'}
          </p>
          {customers.length === 0 && (
            <button
              type="button"
              onClick={onOpenNewCustomer}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              Agregar cliente
            </button>
          )}
        </section>
      ) : (
        <>
          {/* Mobile & Tablet Cards */}
          <div className="xl:hidden grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
            {filteredCustomers.map((customer) => {
              const health = getCustomerCreditStatus(customer);
              const whatsappUrl = buildCustomerWhatsAppUrl(customer, sales, payments);
              return (
                <article
                  key={customer.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onOpenStatement(customer.id)}
                        className="text-sm font-semibold text-slate-900 hover:text-blue-700 text-left cursor-pointer leading-snug"
                      >
                        {customer.name}
                      </button>
                      <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        {customer.phone}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] text-slate-500">Saldo pendiente</p>
                      <p
                        className={`font-mono tabular-nums text-base font-semibold ${
                          customer.currentBalance > 0 ? 'text-amber-800' : 'text-emerald-700'
                        }`}
                      >
                        {formatCurrency(customer.currentBalance)}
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
                        {health.paidPercent}% pagado
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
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

                  <div className="grid grid-cols-2 gap-4 text-xs pt-2.5 border-t border-slate-100">
                    <div>
                      <p className="text-slate-500">Compras acumuladas</p>
                      <p className="font-mono tabular-nums text-slate-800 font-medium mt-0.5">
                        {formatCurrency(customer.totalPurchases)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Límite crédito</p>
                      <p className="font-mono tabular-nums text-slate-800 font-medium mt-0.5">
                        {formatCurrency(customer.creditLimit)}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {customer.currentBalance > 0 && (
                        <button
                          type="button"
                          aria-label={`Abonar a ${customer.name}`}
                          onClick={() => onOpenPayment(customer.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                        >
                          <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                          Abonar
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Ver estado de cuenta de ${customer.name}`}
                        onClick={() => onOpenStatement(customer.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        Estado
                      </button>
                    </div>

                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Descargar estado de cuenta PDF de ${customer.name}`}
                        title="Descargar estado de cuenta PDF"
                        onClick={() => onDownloadStatementPdf(customer)}
                        className="p-2 text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                      >
                        <FileDown className="w-4 h-4" aria-hidden="true" />
                      </button>
                      {whatsappUrl ? (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Enviar estado de cuenta por WhatsApp a ${customer.name}`}
                          title="Enviar estado de cuenta por WhatsApp"
                          className="p-2 text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors inline-flex items-center justify-center"
                        >
                          <svg
                            className="w-4 h-4"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            aria-hidden="true"
                          >
                            <path d="M12.03 2C6.5 2 2.02 6.48 2.02 12c0 1.77.46 3.5 1.34 5.02L2 22l5.12-1.34A9.94 9.94 0 0 0 12.03 22C17.55 22 22 17.52 22 12S17.55 2 12.03 2Zm0 18.18c-1.5 0-2.97-.4-4.26-1.16l-.3-.18-3.04.8.81-2.96-.2-.31A8.14 8.14 0 0 1 3.84 12c0-4.51 3.68-8.18 8.2-8.18 4.5 0 8.17 3.67 8.17 8.18 0 4.51-3.67 8.18-8.18 8.18Zm4.49-6.13c-.25-.12-1.46-.72-1.68-.8-.23-.08-.39-.12-.56.12-.16.25-.64.8-.78.97-.14.16-.29.19-.54.06-.25-.12-1.04-.38-1.98-1.22-.73-.65-1.23-1.46-1.37-1.7-.15-.25-.02-.38.1-.5.12-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.41-.56-.42h-.47c-.17 0-.44.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.01 2.57c.13.16 1.75 2.67 4.24 3.74.59.26 1.06.41 1.42.52.6.19 1.14.16 1.57.1.48-.07 1.46-.6 1.66-1.17.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29Z" />
                          </svg>
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled
                          aria-label={`Sin número válido para WhatsApp de ${customer.name}`}
                          title="Sin número telefónico válido"
                          className="p-2 text-slate-300 bg-slate-50 rounded-lg cursor-not-allowed"
                        >
                          <svg
                            className="w-4 h-4"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            aria-hidden="true"
                          >
                            <path d="M12.03 2C6.5 2 2.02 6.48 2.02 12c0 1.77.46 3.5 1.34 5.02L2 22l5.12-1.34A9.94 9.94 0 0 0 12.03 22C17.55 22 22 17.52 22 12S17.55 2 12.03 2Zm0 18.18c-1.5 0-2.97-.4-4.26-1.16l-.3-.18-3.04.8.81-2.96-.2-.31A8.14 8.14 0 0 1 3.84 12c0-4.51 3.68-8.18 8.2-8.18 4.5 0 8.17 3.67 8.17 8.18 0 4.51-3.67 8.18-8.18 8.18Zm4.49-6.13c-.25-.12-1.46-.72-1.68-.8-.23-.08-.39-.12-.56.12-.16.25-.64.8-.78.97-.14.16-.29.19-.54.06-.25-.12-1.04-.38-1.98-1.22-.73-.65-1.23-1.46-1.37-1.7-.15-.25-.02-.38.1-.5.12-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.41-.56-.42h-.47c-.17 0-.44.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.01 2.57c.13.16 1.75 2.67 4.24 3.74.59.26 1.06.41 1.42.52.6.19 1.14.16 1.57.1.48-.07 1.46-.6 1.66-1.17.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29Z" />
                          </svg>
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Editar cliente ${customer.name}`}
                        onClick={() => onEditCustomer(customer)}
                        className="p-2 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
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
                    <th className="py-3 px-4">Cliente</th>
                    <th className="py-3 px-4 whitespace-nowrap">Estado</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Compras acumuladas</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Límite crédito</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Saldo pendiente</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredCustomers.map((customer) => {
                    const health = getCustomerCreditStatus(customer);
                    const whatsappUrl = buildCustomerWhatsAppUrl(customer, sales, payments);
                    return (
                      <tr key={customer.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 min-w-[200px]">
                          <button
                            type="button"
                            onClick={() => onOpenStatement(customer.id)}
                            className="font-medium text-slate-900 hover:text-blue-700 text-left cursor-pointer"
                          >
                            {customer.name}
                          </button>
                          <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                            {customer.phone}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="space-y-1 w-36">
                            <div className="flex items-center justify-between gap-2 text-xs">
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
                                {health.paidPercent}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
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
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatCurrency(customer.totalPurchases)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatCurrency(customer.creditLimit)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                          <span
                            className={
                              customer.currentBalance > 0 ? 'text-amber-800' : 'text-emerald-700'
                            }
                          >
                            {formatCurrency(customer.currentBalance)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {customer.currentBalance > 0 && (
                              <button
                                type="button"
                                aria-label={`Abonar a ${customer.name}`}
                                onClick={() => onOpenPayment(customer.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors cursor-pointer"
                              >
                                <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                                Abonar
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Ver estado de cuenta de ${customer.name}`}
                              onClick={() => onOpenStatement(customer.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                              Estado
                            </button>
                            <button
                              type="button"
                              aria-label={`Descargar estado de cuenta PDF de ${customer.name}`}
                              title="Descargar estado de cuenta PDF"
                              onClick={() => onDownloadStatementPdf(customer)}
                              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            >
                              <FileDown className="w-4 h-4" aria-hidden="true" />
                            </button>
                            {whatsappUrl ? (
                              <a
                                href={whatsappUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Enviar estado de cuenta por WhatsApp a ${customer.name}`}
                                title="Enviar estado de cuenta por WhatsApp"
                                className="p-1.5 text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 rounded-md transition-colors inline-flex items-center justify-center"
                              >
                                <svg
                                  className="w-4 h-4"
                                  viewBox="0 0 24 24"
                                  fill="currentColor"
                                  aria-hidden="true"
                                >
                                  <path d="M12.03 2C6.5 2 2.02 6.48 2.02 12c0 1.77.46 3.5 1.34 5.02L2 22l5.12-1.34A9.94 9.94 0 0 0 12.03 22C17.55 22 22 17.52 22 12S17.55 2 12.03 2Zm0 18.18c-1.5 0-2.97-.4-4.26-1.16l-.3-.18-3.04.8.81-2.96-.2-.31A8.14 8.14 0 0 1 3.84 12c0-4.51 3.68-8.18 8.2-8.18 4.5 0 8.17 3.67 8.17 8.18 0 4.51-3.67 8.18-8.18 8.18Zm4.49-6.13c-.25-.12-1.46-.72-1.68-.8-.23-.08-.39-.12-.56.12-.16.25-.64.8-.78.97-.14.16-.29.19-.54.06-.25-.12-1.04-.38-1.98-1.22-.73-.65-1.23-1.46-1.37-1.7-.15-.25-.02-.38.1-.5.12-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.41-.56-.42h-.47c-.17 0-.44.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.01 2.57c.13.16 1.75 2.67 4.24 3.74.59.26 1.06.41 1.42.52.6.19 1.14.16 1.57.1.48-.07 1.46-.6 1.66-1.17.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29Z" />
                                </svg>
                              </a>
                            ) : (
                              <button
                                type="button"
                                disabled
                                aria-label={`Sin número válido para WhatsApp de ${customer.name}`}
                                title="Sin número telefónico válido"
                                className="p-1.5 text-slate-300 rounded-md cursor-not-allowed"
                              >
                                <svg
                                  className="w-4 h-4"
                                  viewBox="0 0 24 24"
                                  fill="currentColor"
                                  aria-hidden="true"
                                >
                                  <path d="M12.03 2C6.5 2 2.02 6.48 2.02 12c0 1.77.46 3.5 1.34 5.02L2 22l5.12-1.34A9.94 9.94 0 0 0 12.03 22C17.55 22 22 17.52 22 12S17.55 2 12.03 2Zm0 18.18c-1.5 0-2.97-.4-4.26-1.16l-.3-.18-3.04.8.81-2.96-.2-.31A8.14 8.14 0 0 1 3.84 12c0-4.51 3.68-8.18 8.2-8.18 4.5 0 8.17 3.67 8.17 8.18 0 4.51-3.67 8.18-8.18 8.18Zm4.49-6.13c-.25-.12-1.46-.72-1.68-.8-.23-.08-.39-.12-.56.12-.16.25-.64.8-.78.97-.14.16-.29.19-.54.06-.25-.12-1.04-.38-1.98-1.22-.73-.65-1.23-1.46-1.37-1.7-.15-.25-.02-.38.1-.5.12-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.56-1.34-.76-1.84-.2-.48-.4-.41-.56-.42h-.47c-.17 0-.44.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.01 2.57c.13.16 1.75 2.67 4.24 3.74.59.26 1.06.41 1.42.52.6.19 1.14.16 1.57.1.48-.07 1.46-.6 1.66-1.17.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29Z" />
                                </svg>
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Editar cliente ${customer.name}`}
                              onClick={() => onEditCustomer(customer)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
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
