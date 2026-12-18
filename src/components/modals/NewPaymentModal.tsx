import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import type { Customer, Payment, PaymentMethod } from '../../types/store';
import {
  PAYMENT_METHOD_LABELS,
  SCHEMA_LIMITS,
  computePaymentEditMaxBalance,
  formatCurrency,
  getTodayDateString,
  roundMoney,
  validatePaymentInput,
} from '../../utils/ledger';

export interface NewPaymentSubmitData {
  customerId: string;
  customerName: string;
  amount: number;
  method: PaymentMethod;
  note: string;
  paymentDate: string;
}

interface NewPaymentModalProps {
  open: boolean;
  customers: Customer[];
  initialCustomerId: string | null;
  editingPayment?: Payment | null;
  onClose: () => void;
  onSubmit: (
    data: NewPaymentSubmitData,
    customer: Customer,
    existingPaymentId?: string,
  ) => Promise<void> | void;
}

export function NewPaymentModal({
  open,
  customers,
  initialCustomerId,
  editingPayment = null,
  onClose,
  onSubmit,
}: NewPaymentModalProps) {
  const selectableCustomers = useMemo(
    () =>
      customers
        .filter(
          (c) =>
            c.currentBalance > 0 || (editingPayment ? c.id === editingPayment.customerId : false),
        )
        .sort((a, b) => b.currentBalance - a.currentBalance || a.name.localeCompare(b.name)),
    [customers, editingPayment],
  );

  const [customerId, setCustomerId] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('efectivo');
  const [note, setNote] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayDateString());
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (editingPayment) {
      setCustomerId(editingPayment.customerId);
      setAmountStr(String(editingPayment.amount));
      setMethod(editingPayment.method);
      setNote(editingPayment.note);
      setPaymentDate(editingPayment.paymentDate);
    } else {
      const debtors = customers
        .filter((c) => c.currentBalance > 0)
        .sort((a, b) => b.currentBalance - a.currentBalance);
      const defaultId =
        initialCustomerId && debtors.some((d) => d.id === initialCustomerId)
          ? initialCustomerId
          : (debtors[0]?.id ?? '');
      setCustomerId(defaultId);
      setAmountStr('');
      setMethod('efectivo');
      setNote('');
      setPaymentDate(getTodayDateString());
    }
    setError(null);
    setSubmitting(false);
    // Intentionally initialize only when modal opens or edited payment changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingPayment, initialCustomerId]);

  const selectedCustomer = useMemo(
    () => selectableCustomers.find((c) => c.id === customerId) ?? null,
    [selectableCustomers, customerId],
  );

  const maxAvailableBalance = computePaymentEditMaxBalance(selectedCustomer, editingPayment);

  const amount = Number.parseFloat(amountStr) || 0;
  const projectedBalance = selectedCustomer
    ? roundMoney(Math.max(0, maxAvailableBalance - Math.max(0, amount)))
    : 0;

  if (!open) return null;

  const setQuickFraction = (fraction: number) => {
    if (!selectedCustomer) return;
    const val = roundMoney(maxAvailableBalance * fraction);
    setAmountStr(String(val));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) {
      setError('No hay clientes disponibles para aplicar este abono.');
      return;
    }

    const validationError = validatePaymentInput(
      {
        customerId: selectedCustomer.id,
        amount,
        method,
        note,
        paymentDate,
      },
      maxAvailableBalance,
    );

    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(
        {
          customerId: selectedCustomer.id,
          customerName: selectedCustomer.name,
          amount: roundMoney(amount),
          method,
          note: note.trim(),
          paymentDate,
        },
        selectedCustomer,
        editingPayment?.id,
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : editingPayment
            ? 'No se pudo actualizar el abono.'
            : 'No se pudo registrar el abono.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-payment-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md my-auto overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2
              id="new-payment-modal-title"
              className="font-display text-base font-semibold text-slate-900"
            >
              {editingPayment ? 'Editar abono' : 'Registrar abono'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {editingPayment
                ? 'Modifica cliente, monto, método o fecha y recalcula los saldos asociados'
                : 'Aplica un pago parcial o liquidación total al saldo del cliente'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de abono"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {selectableCustomers.length === 0 ? (
            <div className="py-4 text-center text-sm text-slate-600">
              Ningún cliente tiene saldo pendiente en este momento.
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <label htmlFor="pay-customer" className="block text-xs font-medium text-slate-700">
                  Cliente
                </label>
                <select
                  id="pay-customer"
                  value={customerId}
                  onChange={(e) => {
                    setCustomerId(e.target.value);
                    setError(null);
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                >
                  {selectableCustomers.map((c) => {
                    const effective = computePaymentEditMaxBalance(c, editingPayment);
                    return (
                      <option key={c.id} value={c.id}>
                        {c.name} — {editingPayment && c.id === editingPayment.customerId
                          ? `Disponible ${formatCurrency(effective)}`
                          : `Debe ${formatCurrency(effective)}`}
                      </option>
                    );
                  })}
                </select>
              </div>

              {selectedCustomer && (
                <div className="py-3 px-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs gap-3">
                  <span className="text-slate-600">
                    {editingPayment && selectedCustomer.id === editingPayment.customerId
                      ? 'Saldo antes de este abono'
                      : 'Saldo pendiente actual'}
                  </span>
                  <span className="font-mono tabular-nums text-sm font-semibold text-amber-800 shrink-0">
                    {formatCurrency(maxAvailableBalance)}
                  </span>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="pay-amount" className="block text-xs font-medium text-slate-700">
                    Monto del abono (MXN)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setQuickFraction(0.25)}
                      className="px-2 py-0.5 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                    >
                      25%
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickFraction(0.5)}
                      className="px-2 py-0.5 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                    >
                      50%
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickFraction(1)}
                      className="px-2 py-0.5 text-[11px] font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded cursor-pointer"
                    >
                      Liquidar
                    </button>
                  </div>
                </div>
                <input
                  id="pay-amount"
                  type="number"
                  min={0.01}
                  step="0.01"
                  value={amountStr}
                  onChange={(e) => {
                    setAmountStr(e.target.value);
                    setError(null);
                  }}
                  placeholder="0.00"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="pay-method" className="block text-xs font-medium text-slate-700">
                    Método de pago
                  </label>
                  <select
                    id="pay-method"
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  >
                    {(['efectivo', 'transferencia', 'tarjeta'] as const).map((m) => (
                      <option key={m} value={m}>
                        {PAYMENT_METHOD_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="pay-date" className="block text-xs font-medium text-slate-700">
                    Fecha del abono
                  </label>
                  <input
                    id="pay-date"
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pay-note" className="block text-xs font-medium text-slate-700">
                  Nota o referencia (opcional)
                </label>
                <input
                  id="pay-note"
                  type="text"
                  maxLength={SCHEMA_LIMITS.paymentNoteMax}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ej. Abono quincena, folio SPEI..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              {selectedCustomer && amount > 0 && roundMoney(amount) <= maxAvailableBalance && (
                <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-600">
                    {editingPayment ? 'Nuevo saldo tras guardar' : 'Nuevo saldo tras abono'}
                  </span>
                  <span className="font-mono tabular-nums text-sm font-semibold text-emerald-700">
                    {formatCurrency(projectedBalance)}
                  </span>
                </div>
              )}
            </>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            {selectableCustomers.length > 0 && (
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting
                  ? 'Guardando...'
                  : editingPayment
                    ? 'Guardar cambios'
                    : 'Confirmar abono'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
