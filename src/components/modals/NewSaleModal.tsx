import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Percent, Plus, Trash2, X } from 'lucide-react';
import type {
  Customer,
  PaymentMethod,
  PaymentType,
  ProductCategory,
  Sale,
  SaleItem,
} from '../../types/store';
import {
  CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  SCHEMA_LIMITS,
  computeMultiItemSaleSummary,
  computeSaleItemAmounts,
  formatCurrency,
  formatDiscountPercent,
  getSaleItems,
  getTodayDateString,
  validateMultiItemSaleInput,
  type SaleItemDraft,
} from '../../utils/ledger';

export interface NewSaleSubmitData {
  concept: string;
  category: ProductCategory;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  discountTotal: number;
  items: SaleItem[];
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
  editingSale?: Sale | null;
  onClose: () => void;
  onSubmit: (data: NewSaleSubmitData, existingSaleId?: string) => Promise<void> | void;
  onQuickCreateCustomer: () => void;
}

interface SaleItemFormRow {
  rowId: string;
  concept: string;
  category: ProductCategory;
  quantityStr: string;
  unitPriceStr: string;
  discountEnabled: boolean;
  discountPercentStr: string;
}

function createEmptyItemRow(index: number): SaleItemFormRow {
  return {
    rowId: `item_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    concept: '',
    category: 'tenis',
    quantityStr: '1',
    unitPriceStr: '',
    discountEnabled: false,
    discountPercentStr: '',
  };
}

function rowToDraft(row: SaleItemFormRow): SaleItemDraft {
  return {
    concept: row.concept,
    category: row.category,
    quantity: Number.parseInt(row.quantityStr, 10) || 0,
    unitPrice: Number.parseFloat(row.unitPriceStr) || 0,
    discountEnabled: row.discountEnabled,
    discountPercent: row.discountEnabled ? Number.parseFloat(row.discountPercentStr) || 0 : 0,
  };
}

function rowsFromSale(sale: Sale): SaleItemFormRow[] {
  return getSaleItems(sale).map((item, idx) => ({
    rowId: `edit_${sale.id}_${idx}`,
    concept: item.concept,
    category: item.category,
    quantityStr: String(item.quantity),
    unitPriceStr: String(item.unitPrice),
    discountEnabled: Boolean(item.discountEnabled),
    discountPercentStr: item.discountEnabled ? String(item.discountPercent) : '',
  }));
}

export function NewSaleModal({
  open,
  customers,
  editingSale = null,
  onClose,
  onSubmit,
  onQuickCreateCustomer,
}: NewSaleModalProps) {
  const [rows, setRows] = useState<SaleItemFormRow[]>(() => [createEmptyItemRow(0)]);
  const [paymentType, setPaymentType] = useState<PaymentType>('contado');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [downPaymentStr, setDownPaymentStr] = useState('0');
  const [customerId, setCustomerId] = useState('');
  const [saleDate, setSaleDate] = useState(getTodayDateString());
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      if (editingSale) {
        setRows(rowsFromSale(editingSale));
        setPaymentType(editingSale.paymentType);
        setPaymentMethod(editingSale.paymentMethod);
        setDownPaymentStr(
          editingSale.paymentType === 'credito' ? String(editingSale.downPayment) : '0',
        );
        setCustomerId(editingSale.customerId);
        setSaleDate(editingSale.saleDate);
      } else {
        setRows([createEmptyItemRow(0)]);
        setPaymentType('contado');
        setPaymentMethod('efectivo');
        setDownPaymentStr('0');
        setCustomerId('');
        setSaleDate(getTodayDateString());
      }
      setError(null);
      setSubmitting(false);
    }
  }, [open, editingSale]);

  const rawDownPayment = Number.parseFloat(downPaymentStr) || 0;

  const itemDrafts = useMemo(() => rows.map(rowToDraft), [rows]);

  const summary = useMemo(
    () => computeMultiItemSaleSummary(itemDrafts, paymentType, rawDownPayment),
    [itemDrafts, paymentType, rawDownPayment],
  );

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === customerId) ?? null,
    [customers, customerId],
  );

  const previousCreditForSelected =
    editingSale && selectedCustomer && editingSale.customerId === selectedCustomer.id
      ? editingSale.creditAmount
      : 0;

  const exceedsCreditLimit =
    paymentType === 'credito' &&
    selectedCustomer !== null &&
    selectedCustomer.creditLimit > 0 &&
    Math.max(0, selectedCustomer.currentBalance - previousCreditForSelected) +
      summary.creditAmount >
      selectedCustomer.creditLimit;

  if (!open) return null;

  const updateRow = (rowId: string, patch: Partial<SaleItemFormRow>) => {
    setRows((prev) =>
      prev.map((row) => (row.rowId === rowId ? { ...row, ...patch } : row)),
    );
  };

  const handleAddRow = () => {
    if (rows.length >= SCHEMA_LIMITS.saleMaxItems) return;
    setRows((prev) => [...prev, createEmptyItemRow(prev.length)]);
  };

  const handleRemoveRow = (rowId: string) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((row) => row.rowId !== rowId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateMultiItemSaleInput({
      items: itemDrafts,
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
      await onSubmit(
        {
          concept: summary.summaryConcept,
          category: summary.primaryCategory,
          quantity: summary.totalQuantity,
          unitPrice: summary.effectiveUnitPrice,
          subtotal: summary.subtotal,
          discountTotal: summary.discountTotal,
          items: summary.items,
          paymentType,
          paymentMethod,
          downPayment: summary.downPayment,
          creditAmount: summary.creditAmount,
          total: summary.total,
          customerId: selectedCustomer ? selectedCustomer.id : '',
          customerName: selectedCustomer ? selectedCustomer.name : 'Público general',
          saleDate,
        },
        editingSale?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la venta.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-sale-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] my-auto flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2
              id="new-sale-modal-title"
              className="font-display text-base font-semibold text-slate-900"
            >
              {editingSale ? 'Editar venta' : 'Registrar nueva venta'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {editingSale
                ? 'Actualiza artículos, descuentos, modalidad o cliente y recalcula los saldos asociados'
                : 'Agrega uno o varios artículos y activa descuentos individuales por producto'}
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

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0" noValidate>
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* Products / Items Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  Artículos de la venta ({rows.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddRow}
                  disabled={rows.length >= SCHEMA_LIMITS.saleMaxItems}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Agregar artículo
                </button>
              </div>

              <div className="space-y-3">
                {rows.map((row, idx) => {
                  const computed = computeSaleItemAmounts(itemDrafts[idx]);
                  const hasValidPrice = computed.unitPrice > 0 && computed.quantity > 0;
                  const hasActiveDiscount =
                    row.discountEnabled && computed.discountPercent > 0 && hasValidPrice;

                  return (
                    <div
                      key={row.rowId}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          {rows.length > 1 ? `Artículo #${idx + 1}` : 'Detalle del producto'}
                        </span>
                        {rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.rowId)}
                            aria-label={`Quitar artículo ${idx + 1}`}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Quitar
                          </button>
                        )}
                      </div>

                      {/* Concept + Category */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-6 space-y-1">
                          <label
                            htmlFor={`sale-concept-${row.rowId}`}
                            className="block text-xs font-medium text-slate-700"
                          >
                            Producto o concepto
                          </label>
                          <input
                            id={`sale-concept-${row.rowId}`}
                            type="text"
                            maxLength={SCHEMA_LIMITS.saleConceptMax}
                            value={row.concept}
                            onChange={(e) => updateRow(row.rowId, { concept: e.target.value })}
                            placeholder="Ej. Nike Dunk Low Talla 27, Sudadera..."
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                            required
                          />
                        </div>

                        <div className="sm:col-span-6 space-y-1">
                          <span className="block text-xs font-medium text-slate-700">Categoría</span>
                          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.25fr)] gap-1 p-1 bg-slate-200/70 rounded-lg">
                            {(['tenis', 'ropa', 'accesorios'] as const).map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => updateRow(row.rowId, { category: cat })}
                                aria-pressed={row.category === cat}
                                className={`py-1.5 px-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                                  row.category === cat
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {CATEGORY_LABELS[cat]}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Quantity + Unit Price */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label
                            htmlFor={`sale-qty-${row.rowId}`}
                            className="block text-xs font-medium text-slate-700"
                          >
                            Cantidad
                          </label>
                          <input
                            id={`sale-qty-${row.rowId}`}
                            type="number"
                            min={1}
                            max={SCHEMA_LIMITS.saleQuantityMax}
                            step={1}
                            value={row.quantityStr}
                            onChange={(e) => updateRow(row.rowId, { quantityStr: e.target.value })}
                            className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                            required
                          />
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor={`sale-price-${row.rowId}`}
                            className="block text-xs font-medium text-slate-700"
                          >
                            Precio del producto (MXN)
                          </label>
                          <input
                            id={`sale-price-${row.rowId}`}
                            type="number"
                            min={1}
                            max={SCHEMA_LIMITS.saleUnitPriceMax}
                            step="0.01"
                            value={row.unitPriceStr}
                            onChange={(e) => updateRow(row.rowId, { unitPriceStr: e.target.value })}
                            placeholder="0.00"
                            className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                            required
                          />
                        </div>
                      </div>

                      {/* Per-Item Discount Toggle + Calculation */}
                      <div className="pt-2.5 border-t border-slate-200/80 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor={`sale-discount-toggle-${row.rowId}`}
                            className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none"
                          >
                            <input
                              id={`sale-discount-toggle-${row.rowId}`}
                              type="checkbox"
                              checked={row.discountEnabled}
                              onChange={(e) =>
                                updateRow(row.rowId, {
                                  discountEnabled: e.target.checked,
                                  discountPercentStr: e.target.checked
                                    ? row.discountPercentStr || '10'
                                    : '',
                                })
                              }
                              className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                            />
                            <Percent className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                            <span>Aplicar descuento (%) a este artículo</span>
                          </label>

                          {hasValidPrice && !row.discountEnabled && (
                            <span className="text-xs font-mono tabular-nums text-slate-600">
                              Importe:{' '}
                              <strong className="text-slate-900">
                                {formatCurrency(computed.lineTotal)}
                              </strong>
                            </span>
                          )}
                        </div>

                        {row.discountEnabled && (
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-white border border-emerald-200/80 rounded-lg p-3">
                            <div className="sm:col-span-4 space-y-1">
                              <label
                                htmlFor={`sale-discount-pct-${row.rowId}`}
                                className="block text-xs font-medium text-slate-700"
                              >
                                Descuento (%)
                              </label>
                              <div className="relative">
                                <input
                                  id={`sale-discount-pct-${row.rowId}`}
                                  type="number"
                                  min={0.01}
                                  max={100}
                                  step="0.5"
                                  value={row.discountPercentStr}
                                  onChange={(e) =>
                                    updateRow(row.rowId, { discountPercentStr: e.target.value })
                                  }
                                  placeholder="10"
                                  className="w-full pl-3 pr-7 py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                                />
                                <span
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 pointer-events-none"
                                  aria-hidden="true"
                                >
                                  %
                                </span>
                              </div>
                            </div>

                            <div className="sm:col-span-8 flex flex-wrap items-center justify-between gap-2 sm:pl-2">
                              <div>
                                <p className="text-[11px] text-slate-500">Precio final unitario</p>
                                <p className="font-mono tabular-nums text-sm font-semibold text-emerald-700">
                                  {formatCurrency(computed.finalUnitPrice)}
                                  {hasActiveDiscount && (
                                    <span className="ml-1.5 text-xs font-normal text-slate-400 line-through">
                                      {formatCurrency(computed.unitPrice)}
                                    </span>
                                  )}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-[11px] text-slate-500">
                                  Total artículo
                                  {hasActiveDiscount
                                    ? ` (-${formatDiscountPercent(computed.discountPercent)})`
                                    : ''}
                                </p>
                                <p className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                                  {formatCurrency(computed.lineTotal)}
                                  {hasActiveDiscount && (
                                    <span className="ml-1.5 text-[11px] font-medium text-emerald-700">
                                      (-{formatCurrency(computed.discountAmount)})
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sale Date & Payment Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-slate-700">Modalidad de venta</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentType('contado')}
                    aria-pressed={paymentType === 'contado'}
                    className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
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
                    className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      paymentType === 'credito'
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Crédito directo
                  </button>
                </div>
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
                  {paymentType === 'credito'
                    ? 'Selecciona un cliente...'
                    : 'Público general (sin asignar)'}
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
            <div
              className={`grid gap-4 ${paymentType === 'credito' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}
            >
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
                  <label
                    htmlFor="sale-downpayment"
                    className="block text-xs font-medium text-slate-700"
                  >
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
          </div>

          {/* Sticky Financial Summary & Footer Actions */}
          <div className="px-5 sm:px-6 py-4 border-t border-slate-200 bg-slate-50/70 space-y-3 shrink-0">
            <div className="space-y-1.5 text-sm">
              {summary.discountTotal > 0 && (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Subtotal sin descuento</span>
                    <span className="font-mono tabular-nums text-slate-600">
                      {formatCurrency(summary.subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-emerald-700 font-medium">Descuento aplicado</span>
                    <span className="font-mono tabular-nums font-semibold text-emerald-700">
                      -{formatCurrency(summary.discountTotal)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex items-center justify-between">
                <span className="text-slate-700 font-medium">Total de venta</span>
                <span className="font-mono tabular-nums text-base font-bold text-slate-900">
                  {formatCurrency(summary.total)}
                </span>
              </div>
              {paymentType === 'credito' && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs border-t border-slate-200/70">
                  <span className="text-slate-500">
                    Pago hoy:{' '}
                    <strong className="font-mono tabular-nums text-emerald-700">
                      {formatCurrency(summary.downPayment)}
                    </strong>
                  </span>
                  <span className="text-slate-600 font-medium">
                    Saldo a crédito:{' '}
                    <strong className="font-mono tabular-nums text-amber-800">
                      {formatCurrency(Math.max(0, summary.creditAmount))}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5">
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
                {submitting
                  ? 'Guardando...'
                  : editingSale
                    ? 'Guardar cambios'
                    : 'Guardar venta'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
