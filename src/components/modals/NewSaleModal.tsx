import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import type {
  Customer,
  PaymentMethod,
  PaymentType,
  ProductCategory,
} from '../../types/store';
import {
  CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  SCHEMA_LIMITS,
  computeSaleAmounts,
  formatCurrency,
  getTodayDateString,
  validateSaleInput,
} from '../../utils/ledger';

export interface NewSaleSubmitData {
  concept: string;
  category: ProductCategory;
  quantity: number;
  unitPrice: number;
  paymentType: PaymentType;
  paymentMethod: PaymentMethod;
  downPayment: number;
  creditAmount: number;
  total: number;
  customerId: string;
  customerName: string;
  saleDate: string;
}

interface NewSaleModalProps {
  open: boolean;
  customers: Customer[];
  onClose: () => void;
  onSubmit: (data: NewSaleSubmitData) => Promise<void> | void;
  onQuickCreateCustomer: () => void;
}

export function NewSaleModal({
  open,
  customers,
  onClose,
  onSubmit,
  onQuickCreateCustomer,
}: NewSaleModalProps) {
  const [concept, setConcept] = useState('');
  const [category, setCategory] = useState<ProductCategory>('tenis');
  const [quantityStr, setQuantityStr] = useState('1');
  const [unitPriceStr, setUnitPriceStr] = useState('');
  const [paymentType, setPaymentType] = useState<PaymentType>('contado');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [downPaymentStr, setDownPaymentStr] = useState('0');
  const [customerId, setCustomerId] = useState('');
  const [saleDate, setSaleDate] = useState(getTodayDateString());
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setConcept('');
      setCategory('tenis');
      setQuantityStr('1');
      setUnitPriceStr('');
      setPaymentType('contado');
      setPaymentMethod('efectivo');
      setDownPaymentStr('0');
      setCustomerId('');
      setSaleDate(getTodayDateString());
      setError(null);
      setSubmitting(false);
    }
  }, [open]);

  const quantity = Number.parseInt(quantityStr, 10) || 0;
  const unitPrice = Number.parseFloat(unitPriceStr) || 0;
  const rawDownPayment = Number.parseFloat(downPaymentStr) || 0;

  const amounts = useMemo(
    () => computeSaleAmounts(quantity, unitPrice, paymentType, rawDownPayment),
    [quantity, unitPrice, paymentType, rawDownPayment],
  );

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) ?? null,
    [customers, customerId],
  );

  const exceedsCreditLimit =
    paymentType === 'credito' &&
    selectedCustomer !== null &&
    selectedCustomer.creditLimit > 0 &&
    selectedCustomer.currentBalance + amounts.creditAmount > selectedCustomer.creditLimit;

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateSaleInput({
      concept,
      category,
      quantity,
      unitPrice,
      paymentType,
      paymentMethod,
      downPayment: rawDownPayment,
      customerId,
      saleDate,
    });

    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({
        concept: concept.trim(),
        category,
        quantity,
        unitPrice,
        paymentType,
        paymentMethod,
        downPayment: amounts.downPayment,
        creditAmount: amounts.creditAmount,
        total: amounts.total,
        customerId: selectedCustomer ? selectedCustomer.id : '',
        customerName: selectedCustomer ? selectedCustomer.name : 'Público general',
        saleDate,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la venta.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-sale-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg my-auto overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="new-sale-modal-title" className="font-display text-base font-semibold text-slate-900">
              Registrar nueva venta
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Contado o crédito directo con actualización automática de saldo
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de nueva venta"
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

          {/* Product Concept */}
          <div className="space-y-1.5">
            <label htmlFor="sale-concept" className="block text-xs font-medium text-slate-700">
              Producto o concepto
            </label>
            <input
              id="sale-concept"
              type="text"
              maxLength={SCHEMA_LIMITS.saleConceptMax}
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
              placeholder="Ej. Nike Dunk Low Blanco Talla 27, Sudadera Oversize..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
              required
            />
          </div>

          {/* Category + Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-700">Categoría</span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['tenis', 'ropa', 'accesorios'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    aria-pressed={category === cat}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      category === cat
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sale-date" className="block text-xs font-medium text-slate-700">
                Fecha de venta
              </label>
              <input
                id="sale-date"
                type="date"
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                required
              />
            </div>
          </div>

          {/* Quantity + Unit Price */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="sale-qty" className="block text-xs font-medium text-slate-700">
                Cantidad
              </label>
              <input
                id="sale-qty"
                type="number"
                min={1}
                max={SCHEMA_LIMITS.saleQuantityMax}
                step={1}
                value={quantityStr}
                onChange={(e) => setQuantityStr(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sale-price" className="block text-xs font-medium text-slate-700">
                Precio unitario (MXN)
              </label>
              <input
                id="sale-price"
                type="number"
                min={1}
                max={SCHEMA_LIMITS.saleUnitPriceMax}
                step="0.01"
                value={unitPriceStr}
                onChange={(e) => setUnitPriceStr(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                required
              />
            </div>
          </div>

          {/* Payment Type: Contado vs Crédito */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">Modalidad de venta</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentType('contado')}
                aria-pressed={paymentType === 'contado'}
                className={`py-2.5 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  paymentType === 'contado'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Contado
              </button>
              <button
                type="button"
                onClick={() => setPaymentType('credito')}
                aria-pressed={paymentType === 'credito'}
                className={`py-2.5 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  paymentType === 'credito'
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Crédito directo
              </button>
            </div>
          </div>

          {/* Customer Selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="sale-customer" className="block text-xs font-medium text-slate-700">
                {paymentType === 'credito' ? 'Cliente (obligatorio)' : 'Cliente (opcional)'}
              </label>
              <button
                type="button"
                onClick={onQuickCreateCustomer}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                + Nuevo cliente
              </button>
            </div>
            <select
              id="sale-customer"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            >
              <option value="">
                {paymentType === 'credito' ? 'Selecciona un cliente...' : 'Público general (sin asignar)'}
              </option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — Saldo: {formatCurrency(c.currentBalance)}
                </option>
              ))}
            </select>
            {exceedsCreditLimit && selectedCustomer && (
              <p className="text-xs text-amber-800 pt-0.5">
                Aviso: Esta venta supera el límite de crédito de {selectedCustomer.name} (
                {formatCurrency(selectedCustomer.creditLimit)}). Puedes continuar si lo autorizas.
              </p>
            )}
          </div>

          {/* Payment Method + Optional Down Payment */}
          <div className={`grid gap-4 ${paymentType === 'credito' ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <div className="space-y-1.5">
              <label htmlFor="sale-method" className="block text-xs font-medium text-slate-700">
                {paymentType === 'credito' ? 'Método del enganche' : 'Método de pago'}
              </label>
              <select
                id="sale-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
              >
                {(['efectivo', 'tarjeta', 'transferencia'] as const).map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>

            {paymentType === 'credito' && (
              <div className="space-y-1.5">
                <label htmlFor="sale-downpayment" className="block text-xs font-medium text-slate-700">
                  Enganche inicial (opcional)
                </label>
                <input
                  id="sale-downpayment"
                  type="number"
                  min={0}
                  step="0.01"
                  value={downPaymentStr}
                  onChange={(e) => setDownPaymentStr(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
            )}
          </div>

          {/* Financial Calculation Breakdown */}
          <div className="pt-4 border-t border-slate-200 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total de venta</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {formatCurrency(amounts.total)}
              </span>
            </div>
            {paymentType === 'credito' && (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Pago inicial hoy</span>
                  <span className="font-mono tabular-nums text-emerald-700">
                    {formatCurrency(amounts.downPayment)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 font-medium">Saldo a crédito</span>
                  <span className="font-mono tabular-nums font-semibold text-amber-800">
                    {formatCurrency(Math.max(0, amounts.creditAmount))}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Guardando...' : 'Guardar venta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
