import type {
  ActivityItem,
  CategorySummary,
  Customer,
  CustomerStatementEntry,
  DashboardMetrics,
  DashboardPeriod,
  Payment,
  PaymentMethod,
  PaymentType,
  ProductCategory,
  Sale,
  SaleItem,
  SalesTrendPoint,
} from '../types/store';

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  tenis: 'Tenis',
  ropa: 'Ropa',
  accesorios: 'Accesorios',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
  transferencia: 'Transferencia',
};

export const ALLOWED_USER_EMAIL = 'originalkicksags@gmail.com';

export function isAllowedUserEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === ALLOWED_USER_EMAIL;
}

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  contado: 'Contado',
  credito: 'Crédito directo',
};

// Limits synchronized verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  customerNameMax: 100,
  customerPhoneMax: 30,
  customerNotesMax: 300,
  creditLimitMax: 1000000,
  saleConceptMax: 140,
  saleQuantityMax: 999,
  saleTotalQuantityMax: 9999,
  saleUnitPriceMax: 500000,
  saleMaxItems: 20,
  paymentNoteMax: 200,
  dateRegex: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
} as const;

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function getTodayDateString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function offsetDateString(daysOffset: number, base: Date = new Date()): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setDate(d.getDate() + daysOffset);
  return getTodayDateString(d);
}

export function formatShortDate(dateStr: string): string {
  if (!SCHEMA_LIMITS.dateRegex.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function formatFullDate(dateStr: string): string {
  if (!SCHEMA_LIMITS.dateRegex.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function generateEntityId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export interface CustomerFormInput {
  name: string;
  phone: string;
  creditLimit: number;
  notes: string;
}

export function validateCustomerInput(input: CustomerFormInput): string | null {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const notes = input.notes.trim();
  if (!name) return 'Ingresa el nombre del cliente.';
  if (name.length > SCHEMA_LIMITS.customerNameMax) {
    return `El nombre no puede exceder ${SCHEMA_LIMITS.customerNameMax} caracteres.`;
  }
  if (!phone) return 'Ingresa un teléfono de contacto.';
  if (phone.length > SCHEMA_LIMITS.customerPhoneMax) {
    return `El teléfono no puede exceder ${SCHEMA_LIMITS.customerPhoneMax} caracteres.`;
  }
  if (!Number.isFinite(input.creditLimit) || input.creditLimit < 0) {
    return 'El límite de crédito debe ser un monto válido mayor o igual a 0.';
  }
  if (input.creditLimit > SCHEMA_LIMITS.creditLimitMax) {
    return 'El límite de crédito excede el máximo permitido.';
  }
  if (notes.length > SCHEMA_LIMITS.customerNotesMax) {
    return `Las notas no pueden exceder ${SCHEMA_LIMITS.customerNotesMax} caracteres.`;
  }
  return null;
}

export interface SaleCalculation {
  total: number;
  downPayment: number;
  creditAmount: number;
}

export function computeSaleAmounts(
  quantity: number,
  unitPrice: number,
  paymentType: PaymentType,
  rawDownPayment: number,
): SaleCalculation {
  const total = roundMoney(quantity * unitPrice);
  if (paymentType === 'contado') {
    return {
      total,
      downPayment: total,
      creditAmount: 0,
    };
  }
  const downPayment = roundMoney(Math.max(0, rawDownPayment));
  const creditAmount = roundMoney(total - downPayment);
  return {
    total,
    downPayment,
    creditAmount,
  };
}

export interface SaleFormInput {
  concept: string;
  category: ProductCategory;
  quantity: number;
  unitPrice: number;
  paymentType: PaymentType;
  paymentMethod: PaymentMethod;
  downPayment: number;
  customerId: string;
  saleDate: string;
}

export function validateSaleInput(input: SaleFormInput): string | null {
  const concept = input.concept.trim();
  if (!concept) return 'Describe el producto o concepto de la venta.';
  if (concept.length > SCHEMA_LIMITS.saleConceptMax) {
    return `El concepto no puede exceder ${SCHEMA_LIMITS.saleConceptMax} caracteres.`;
  }
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > SCHEMA_LIMITS.saleQuantityMax) {
    return 'La cantidad debe ser un número entero entre 1 y 999.';
  }
  if (!Number.isFinite(input.unitPrice) || input.unitPrice <= 0 || input.unitPrice > SCHEMA_LIMITS.saleUnitPriceMax) {
    return 'El precio unitario debe ser mayor a $0.';
  }
  if (!SCHEMA_LIMITS.dateRegex.test(input.saleDate)) {
    return 'Selecciona una fecha de venta válida.';
  }
  const { total, downPayment, creditAmount } = computeSaleAmounts(
    input.quantity,
    input.unitPrice,
    input.paymentType,
    input.downPayment,
  );
  if (total <= 0) return 'El total de la venta debe ser mayor a $0.';
  if (input.paymentType === 'credito') {
    if (!input.customerId.trim()) {
      return 'Selecciona un cliente para registrar una venta a crédito directo.';
    }
    if (!Number.isFinite(input.downPayment) || input.downPayment < 0) {
      return 'El enganche no puede ser negativo.';
    }
    if (downPayment >= total) {
      return 'Si el pago cubre el 100% del total, regístrala como venta de Contado.';
    }
    if (creditAmount <= 0) {
      return 'El saldo a crédito debe ser mayor a $0.';
    }
  }
  return null;
}

export interface SaleItemDraft {
  concept: string;
  category: ProductCategory;
  quantity: number;
  unitPrice: number;
  discountEnabled: boolean;
  discountPercent: number;
}

export interface MultiItemSaleSummary {
  items: SaleItem[];
  summaryConcept: string;
  primaryCategory: ProductCategory;
  totalQuantity: number;
  effectiveUnitPrice: number;
  subtotal: number;
  discountTotal: number;
  total: number;
  downPayment: number;
  creditAmount: number;
}

export interface MultiItemSaleFormInput {
  items: SaleItemDraft[];
  paymentType: PaymentType;
  paymentMethod: PaymentMethod;
  downPayment: number;
  customerId: string;
  saleDate: string;
}

export function formatDiscountPercent(percent: number): string {
  const safe = Number.isFinite(percent) ? roundMoney(Math.max(0, Math.min(100, percent))) : 0;
  return Number.isInteger(safe) ? `${safe}%` : `${safe}%`;
}

export function computeSaleItemAmounts(draft: SaleItemDraft): SaleItem {
  const quantity = Number.isFinite(draft.quantity) ? Math.max(0, Math.floor(draft.quantity)) : 0;
  const unitPrice = Number.isFinite(draft.unitPrice) ? roundMoney(Math.max(0, draft.unitPrice)) : 0;
  const discountEnabled = Boolean(draft.discountEnabled);
  const rawPercent =
    discountEnabled && Number.isFinite(draft.discountPercent) ? draft.discountPercent : 0;
  const discountPercent = discountEnabled
    ? roundMoney(Math.max(0, Math.min(100, rawPercent)))
    : 0;

  const subtotal = roundMoney(quantity * unitPrice);
  const finalUnitPrice = discountEnabled
    ? roundMoney(unitPrice * (1 - discountPercent / 100))
    : unitPrice;
  const lineTotal = roundMoney(quantity * finalUnitPrice);
  const discountAmount = roundMoney(Math.max(0, subtotal - lineTotal));

  return {
    concept: draft.concept.trim(),
    category: draft.category,
    quantity,
    unitPrice,
    discountEnabled,
    discountPercent,
    finalUnitPrice,
    subtotal,
    discountAmount,
    lineTotal,
  };
}

export function buildSaleSummaryConcept(items: Pick<SaleItem, 'concept'>[]): string {
  if (items.length === 0) return '';
  const first = items[0].concept.trim();
  if (items.length === 1) {
    return first.slice(0, SCHEMA_LIMITS.saleConceptMax);
  }
  const suffix = ` (+${items.length - 1} más)`;
  const maxBase = Math.max(1, SCHEMA_LIMITS.saleConceptMax - suffix.length);
  const base = first.length > maxBase ? `${first.slice(0, maxBase - 1).trimEnd()}…` : first;
  return `${base}${suffix}`;
}

export function computeMultiItemSaleSummary(
  draftItems: SaleItemDraft[],
  paymentType: PaymentType,
  rawDownPayment: number,
): MultiItemSaleSummary {
  const items = draftItems.map(computeSaleItemAmounts);
  const totalQuantity = items.reduce((acc, item) => acc + item.quantity, 0);
  const subtotal = roundMoney(items.reduce((acc, item) => acc + item.subtotal, 0));
  const total = roundMoney(items.reduce((acc, item) => acc + item.lineTotal, 0));
  const discountTotal = roundMoney(Math.max(0, subtotal - total));

  const downPayment =
    paymentType === 'contado' ? total : roundMoney(Math.max(0, rawDownPayment));
  const creditAmount = paymentType === 'contado' ? 0 : roundMoney(total - downPayment);

  const summaryConcept = buildSaleSummaryConcept(items);
  const primaryCategory: ProductCategory = items[0]?.category ?? 'tenis';

  let effectiveUnitPrice = 0;
  if (items.length === 1) {
    effectiveUnitPrice =
      items[0].finalUnitPrice > 0 ? items[0].finalUnitPrice : items[0].unitPrice;
  } else if (totalQuantity > 0 && total > 0) {
    effectiveUnitPrice = Math.max(
      0.01,
      Math.min(SCHEMA_LIMITS.saleUnitPriceMax, roundMoney(total / totalQuantity)),
    );
  } else if (items[0]) {
    effectiveUnitPrice = items[0].unitPrice;
  }

  return {
    items,
    summaryConcept,
    primaryCategory,
    totalQuantity,
    effectiveUnitPrice,
    subtotal,
    discountTotal,
    total,
    downPayment,
    creditAmount,
  };
}

export function validateMultiItemSaleInput(input: MultiItemSaleFormInput): string | null {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return 'Agrega al menos un artículo a la venta.';
  }
  if (input.items.length > SCHEMA_LIMITS.saleMaxItems) {
    return `Una venta puede incluir máximo ${SCHEMA_LIMITS.saleMaxItems} artículos.`;
  }

  const multiple = input.items.length > 1;
  let totalQuantity = 0;

  for (let i = 0; i < input.items.length; i += 1) {
    const item = input.items[i];
    const prefix = multiple ? `Artículo #${i + 1}: ` : '';
    const concept = item.concept.trim();
    if (!concept) return `${prefix}Describe el producto o concepto.`;
    if (concept.length > SCHEMA_LIMITS.saleConceptMax) {
      return `${prefix}El concepto no puede exceder ${SCHEMA_LIMITS.saleConceptMax} caracteres.`;
    }
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > SCHEMA_LIMITS.saleQuantityMax
    ) {
      return `${prefix}La cantidad debe ser un número entero entre 1 y ${SCHEMA_LIMITS.saleQuantityMax}.`;
    }
    if (
      !Number.isFinite(item.unitPrice) ||
      item.unitPrice <= 0 ||
      item.unitPrice > SCHEMA_LIMITS.saleUnitPriceMax
    ) {
      return `${prefix}El precio unitario debe ser mayor a $0.`;
    }
    if (item.discountEnabled) {
      if (
        !Number.isFinite(item.discountPercent) ||
        item.discountPercent <= 0 ||
        item.discountPercent > 100
      ) {
        return `${prefix}El descuento debe ser un porcentaje mayor a 0% y máximo 100%.`;
      }
    }
    totalQuantity += item.quantity;
  }

  if (totalQuantity > SCHEMA_LIMITS.saleTotalQuantityMax) {
    return `La cantidad total de artículos no puede exceder ${SCHEMA_LIMITS.saleTotalQuantityMax}.`;
  }

  if (!SCHEMA_LIMITS.dateRegex.test(input.saleDate)) {
    return 'Selecciona una fecha de venta válida.';
  }

  const summary = computeMultiItemSaleSummary(
    input.items,
    input.paymentType,
    input.downPayment,
  );
  if (summary.total <= 0) {
    return 'El total final de la venta debe ser mayor a $0.';
  }

  if (input.paymentType === 'credito') {
    if (!input.customerId.trim()) {
      return 'Selecciona un cliente para registrar una venta a crédito directo.';
    }
    if (!Number.isFinite(input.downPayment) || input.downPayment < 0) {
      return 'El enganche no puede ser negativo.';
    }
    if (summary.downPayment >= summary.total) {
      return 'Si el pago cubre el 100% del total, regístrala como venta de Contado.';
    }
    if (summary.creditAmount <= 0) {
      return 'El saldo a crédito debe ser mayor a $0.';
    }
  }

  return null;
}

export function getSaleItems(sale: Sale): SaleItem[] {
  if (Array.isArray(sale.items) && sale.items.length > 0) {
    return sale.items;
  }
  const subtotal = roundMoney(sale.subtotal ?? sale.total);
  const discountAmount = roundMoney(Math.max(0, subtotal - sale.total));
  const unitPrice = roundMoney(sale.unitPrice);
  const finalUnitPrice =
    sale.quantity > 0 ? roundMoney(sale.total / sale.quantity) : unitPrice;
  const discountEnabled = discountAmount > 0 && subtotal > 0;
  const discountPercent = discountEnabled
    ? roundMoney((discountAmount / subtotal) * 100)
    : 0;

  return [
    {
      concept: sale.concept,
      category: sale.category,
      quantity: sale.quantity,
      unitPrice,
      discountEnabled,
      discountPercent,
      finalUnitPrice,
      subtotal,
      discountAmount,
      lineTotal: roundMoney(sale.total),
    },
  ];
}

export function getSaleTotals(sale: Sale): {
  subtotal: number;
  discountTotal: number;
  total: number;
  hasDiscount: boolean;
} {
  const items = getSaleItems(sale);
  const subtotal =
    typeof sale.subtotal === 'number' && Number.isFinite(sale.subtotal)
      ? roundMoney(sale.subtotal)
      : roundMoney(items.reduce((acc, item) => acc + item.subtotal, 0));
  const total = roundMoney(sale.total);
  const discountTotal =
    typeof sale.discountTotal === 'number' && Number.isFinite(sale.discountTotal)
      ? roundMoney(Math.max(0, sale.discountTotal))
      : roundMoney(Math.max(0, subtotal - total));
  return {
    subtotal,
    discountTotal,
    total,
    hasDiscount: discountTotal > 0,
  };
}

export interface PaymentFormInput {
  customerId: string;
  amount: number;
  method: PaymentMethod;
  note: string;
  paymentDate: string;
}

export function validatePaymentInput(input: PaymentFormInput, currentBalance: number): string | null {
  if (!input.customerId.trim()) return 'Selecciona el cliente que realiza el abono.';
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    return 'Ingresa un monto de abono mayor a $0.';
  }
  if (currentBalance <= 0) {
    return 'Este cliente no tiene saldo pendiente por liquidar.';
  }
  if (roundMoney(input.amount) > roundMoney(currentBalance)) {
    return `El abono no puede superar el saldo pendiente (${formatCurrency(currentBalance)}).`;
  }
  if (!SCHEMA_LIMITS.dateRegex.test(input.paymentDate)) {
    return 'Selecciona una fecha válida.';
  }
  if (input.note.trim().length > SCHEMA_LIMITS.paymentNoteMax) {
    return `La nota no puede exceder ${SCHEMA_LIMITS.paymentNoteMax} caracteres.`;
  }
  return null;
}

export function applySaleToCustomer(
  customer: Customer,
  saleTotal: number,
  creditAmount: number,
): Pick<Customer, 'currentBalance' | 'totalPurchases'> {
  return {
    currentBalance: roundMoney(Math.max(0, customer.currentBalance + creditAmount)),
    totalPurchases: roundMoney(Math.max(0, customer.totalPurchases + saleTotal)),
  };
}

export function reverseSaleFromCustomer(
  customer: Customer,
  saleTotal: number,
  creditAmount: number,
): Pick<Customer, 'currentBalance' | 'totalPurchases'> {
  return {
    currentBalance: roundMoney(Math.max(0, customer.currentBalance - creditAmount)),
    totalPurchases: roundMoney(Math.max(0, customer.totalPurchases - saleTotal)),
  };
}

export function applyPaymentToCustomer(
  customer: Customer,
  paymentAmount: number,
): number {
  return roundMoney(Math.max(0, customer.currentBalance - paymentAmount));
}

export function reversePaymentFromCustomer(
  customer: Customer,
  paymentAmount: number,
): number {
  return roundMoney(Math.max(0, customer.currentBalance + paymentAmount));
}

export function computePaymentEditMaxBalance(
  customer: Customer | null,
  editingPayment: Payment | null,
): number {
  if (!customer) return 0;
  if (editingPayment && customer.id === editingPayment.customerId) {
    return roundMoney(Math.max(0, customer.currentBalance + editingPayment.amount));
  }
  return roundMoney(Math.max(0, customer.currentBalance));
}

export interface PaymentBalanceUpdate {
  paymentId: string;
  balanceAfter: number;
  changed: boolean;
}

export interface CustomerLedgerRecomputeResult {
  totalPurchases: number;
  currentBalance: number;
  paymentBalanceUpdates: PaymentBalanceUpdate[];
}

export function recomputeCustomerLedger(
  customer: Customer,
  previousCustomerSales: Sale[],
  previousCustomerPayments: Payment[],
  nextCustomerSales: Sale[],
  nextCustomerPayments: Payment[],
): CustomerLedgerRecomputeResult {
  const prevSalesTotal = roundMoney(
    previousCustomerSales.reduce((acc, s) => acc + s.total, 0),
  );
  const prevCreditTotal = roundMoney(
    previousCustomerSales.reduce((acc, s) => acc + s.creditAmount, 0),
  );
  const prevPaymentsTotal = roundMoney(
    previousCustomerPayments.reduce((acc, p) => acc + p.amount, 0),
  );

  const baselinePurchases = roundMoney(Math.max(0, customer.totalPurchases - prevSalesTotal));
  const prevNetBalance = roundMoney(prevCreditTotal - prevPaymentsTotal);
  const baselineNetBalance =
    prevNetBalance >= 0
      ? roundMoney(Math.max(0, customer.currentBalance - prevNetBalance))
      : roundMoney(Math.max(0, customer.currentBalance));

  const nextSalesTotal = roundMoney(
    nextCustomerSales.reduce((acc, s) => acc + s.total, 0),
  );
  const totalPurchases = roundMoney(Math.max(0, baselinePurchases + nextSalesTotal));

  type LedgerEvent =
    | { kind: 'sale'; kindOrder: 0; date: string; createdAtMs: number; id: string; creditAmount: number }
    | { kind: 'payment'; kindOrder: 1; date: string; createdAtMs: number; id: string; amount: number; previousBalanceAfter: number };

  const events: LedgerEvent[] = [
    ...nextCustomerSales.map((s) => ({
      kind: 'sale' as const,
      kindOrder: 0 as const,
      date: s.saleDate,
      createdAtMs: s.createdAtMs,
      id: s.id,
      creditAmount: s.creditAmount,
    })),
    ...nextCustomerPayments.map((p) => ({
      kind: 'payment' as const,
      kindOrder: 1 as const,
      date: p.paymentDate,
      createdAtMs: p.createdAtMs,
      id: p.id,
      amount: p.amount,
      previousBalanceAfter: roundMoney(p.balanceAfter),
    })),
  ];

  events.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
    if (a.kindOrder !== b.kindOrder) return a.kindOrder - b.kindOrder;
    return a.id.localeCompare(b.id);
  });

  let runningNet = baselineNetBalance;
  const paymentBalanceUpdates: PaymentBalanceUpdate[] = [];

  for (const event of events) {
    if (event.kind === 'sale') {
      runningNet = roundMoney(runningNet + event.creditAmount);
    } else {
      runningNet = roundMoney(runningNet - event.amount);
      const balanceAfter = roundMoney(Math.max(0, runningNet));
      paymentBalanceUpdates.push({
        paymentId: event.id,
        balanceAfter,
        changed: balanceAfter !== event.previousBalanceAfter,
      });
    }
  }

  return {
    totalPurchases,
    currentBalance: roundMoney(Math.max(0, runningNet)),
    paymentBalanceUpdates,
  };
}

export type CreditHealthStatus = 'al-corriente' | 'con-saldo' | 'limite-excedido';

export function getCustomerCreditStatus(customer: Customer): {
  status: CreditHealthStatus;
  label: string;
  utilizationPercent: number;
  paidPercent: number;
  paidAmount: number;
  availableCredit: number;
} {
  const availableCredit = roundMoney(Math.max(0, customer.creditLimit - customer.currentBalance));
  const utilizationPercent =
    customer.creditLimit > 0
      ? Math.min(100, Math.round((customer.currentBalance / customer.creditLimit) * 100))
      : customer.currentBalance > 0
        ? 100
        : 0;

  const paidAmount = roundMoney(Math.max(0, customer.totalPurchases - customer.currentBalance));
  const paidPercent =
    customer.totalPurchases > 0
      ? customer.currentBalance <= 0
        ? 100
        : Math.max(0, Math.min(100, Math.round((paidAmount / customer.totalPurchases) * 100)))
      : 0;

  if (customer.currentBalance <= 0) {
    return {
      status: 'al-corriente',
      label: 'Al corriente',
      utilizationPercent: 0,
      paidPercent,
      paidAmount,
      availableCredit,
    };
  }
  if (customer.creditLimit > 0 && customer.currentBalance >= customer.creditLimit) {
    return {
      status: 'limite-excedido',
      label: 'Límite alcanzado',
      utilizationPercent: 100,
      paidPercent,
      paidAmount,
      availableCredit: 0,
    };
  }
  return {
    status: 'con-saldo',
    label: 'Saldo pendiente',
    utilizationPercent,
    paidPercent,
    paidAmount,
    availableCredit,
  };
}

export function isDateWithinPeriod(
  dateStr: string,
  period: DashboardPeriod,
  referenceDate: Date = new Date(),
): boolean {
  if (period === 'all') return true;
  const days = period === '7d' ? 6 : 29;
  const cutoff = offsetDateString(-days, referenceDate);
  return dateStr >= cutoff;
}

export function computeDashboardMetrics(
  sales: Sale[],
  payments: Payment[],
  customers: Customer[],
  period: DashboardPeriod,
  referenceDate: Date = new Date(),
): DashboardMetrics {
  const filteredSales = sales.filter((s) => isDateWithinPeriod(s.saleDate, period, referenceDate));
  const filteredPayments = payments.filter((p) => isDateWithinPeriod(p.paymentDate, period, referenceDate));

  const totalSales = roundMoney(filteredSales.reduce((acc, s) => acc + s.total, 0));
  const salesCount = filteredSales.length;
  const cashCollected = roundMoney(filteredSales.reduce((acc, s) => acc + s.downPayment, 0));
  const creditIssued = roundMoney(filteredSales.reduce((acc, s) => acc + s.creditAmount, 0));
  const paymentsCollected = roundMoney(filteredPayments.reduce((acc, p) => acc + p.amount, 0));
  const totalInflow = roundMoney(cashCollected + paymentsCollected);

  const totalOutstandingBalance = roundMoney(
    customers.reduce((acc, c) => acc + c.currentBalance, 0),
  );
  const debtorCount = customers.filter((c) => c.currentBalance > 0).length;
  const averageTicket = salesCount > 0 ? roundMoney(totalSales / salesCount) : 0;
  const creditSharePercent = totalSales > 0 ? Math.round((creditIssued / totalSales) * 100) : 0;

  const allCreditIssued = sales.reduce((acc, s) => acc + s.creditAmount, 0);
  const allPaymentsCollected = payments.reduce((acc, p) => acc + p.amount, 0);
  const recoveryRatePercent =
    allCreditIssued > 0
      ? Math.min(100, Math.round((allPaymentsCollected / allCreditIssued) * 100))
      : 100;

  return {
    totalSales,
    salesCount,
    cashCollected,
    creditIssued,
    paymentsCollected,
    totalInflow,
    totalOutstandingBalance,
    debtorCount,
    averageTicket,
    creditSharePercent,
    recoveryRatePercent,
  };
}

export function buildCategoryBreakdown(
  sales: Sale[],
  period: DashboardPeriod,
  referenceDate: Date = new Date(),
): CategorySummary[] {
  const filtered = sales.filter((s) => isDateWithinPeriod(s.saleDate, period, referenceDate));
  const grandTotal = filtered.reduce((acc, s) => acc + s.total, 0);

  const buckets: Record<
    ProductCategory,
    { totalSales: number; units: number; saleIds: Set<string> }
  > = {
    tenis: { totalSales: 0, units: 0, saleIds: new Set() },
    ropa: { totalSales: 0, units: 0, saleIds: new Set() },
    accesorios: { totalSales: 0, units: 0, saleIds: new Set() },
  };

  for (const sale of filtered) {
    for (const item of getSaleItems(sale)) {
      const bucket = buckets[item.category];
      if (!bucket) continue;
      bucket.totalSales = roundMoney(bucket.totalSales + item.lineTotal);
      bucket.units += item.quantity;
      bucket.saleIds.add(sale.id);
    }
  }

  const categories: ProductCategory[] = ['tenis', 'ropa', 'accesorios'];
  return categories
    .map((category) => {
      const bucket = buckets[category];
      const sharePercent = grandTotal > 0 ? Math.round((bucket.totalSales / grandTotal) * 100) : 0;
      return {
        category,
        label: CATEGORY_LABELS[category],
        totalSales: bucket.totalSales,
        units: bucket.units,
        count: bucket.saleIds.size,
        sharePercent,
      };
    })
    .sort((a, b) => b.totalSales - a.totalSales);
}

export function buildSalesTrendSeries(
  sales: Sale[],
  period: DashboardPeriod,
  referenceDate: Date = new Date(),
): SalesTrendPoint[] {
  const filtered = sales.filter((s) => isDateWithinPeriod(s.saleDate, period, referenceDate));

  if (period === '7d') {
    const points: SalesTrendPoint[] = [];
    for (let i = -6; i <= 0; i++) {
      const date = offsetDateString(i, referenceDate);
      const daySales = filtered.filter((s) => s.saleDate === date);
      const contado = roundMoney(daySales.reduce((acc, s) => acc + s.downPayment, 0));
      const credito = roundMoney(daySales.reduce((acc, s) => acc + s.creditAmount, 0));
      points.push({
        date,
        label: formatShortDate(date),
        contado,
        credito,
        total: roundMoney(contado + credito),
      });
    }
    return points;
  }

  // Group by date sorted ascending for 30d or all
  const byDate = new Map<string, { contado: number; credito: number }>();
  for (const sale of filtered) {
    const curr = byDate.get(sale.saleDate) ?? { contado: 0, credito: 0 };
    curr.contado = roundMoney(curr.contado + sale.downPayment);
    curr.credito = roundMoney(curr.credito + sale.creditAmount);
    byDate.set(sale.saleDate, curr);
  }

  const dates = Array.from(byDate.keys()).sort();
  return dates.map((date) => {
    const entry = byDate.get(date)!;
    return {
      date,
      label: formatShortDate(date),
      contado: entry.contado,
      credito: entry.credito,
      total: roundMoney(entry.contado + entry.credito),
    };
  });
}

export function buildRecentActivity(
  sales: Sale[],
  payments: Payment[],
  maxItems: number = 8,
): ActivityItem[] {
  const saleItems: ActivityItem[] = sales.map((s) => {
    const items = getSaleItems(s);
    const prefix =
      items.length > 1 ? `${items.length} artículos` : CATEGORY_LABELS[s.category];
    return {
      id: `sale_${s.id}`,
      kind: 'sale',
      date: s.saleDate,
      createdAtMs: s.createdAtMs,
      title: s.concept,
      subtitle: `${prefix} · ${PAYMENT_TYPE_LABELS[s.paymentType]}`,
      customerName: s.customerName,
      amount: s.total,
      paymentType: s.paymentType,
      category: s.category,
      method: s.paymentMethod,
    };
  });

  const paymentItems: ActivityItem[] = payments.map((p) => {
    const trimmedNote = p.note.trim();
    const title = !trimmedNote
      ? 'Abono a cuenta de crédito'
      : /^abono\b/i.test(trimmedNote)
        ? trimmedNote
        : `Abono · ${trimmedNote}`;
    return {
      id: `payment_${p.id}`,
      kind: 'payment',
      date: p.paymentDate,
      createdAtMs: p.createdAtMs,
      title,
      subtitle: `Abono · ${PAYMENT_METHOD_LABELS[p.method]}`,
      customerName: p.customerName,
      amount: p.amount,
      method: p.method,
    };
  });

  return [...saleItems, ...paymentItems]
    .sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return b.createdAtMs - a.createdAtMs;
    })
    .slice(0, maxItems);
}

export function buildCustomerStatement(
  customerId: string,
  sales: Sale[],
  payments: Payment[],
): CustomerStatementEntry[] {
  const customerSales: CustomerStatementEntry[] = sales
    .filter((s) => s.customerId === customerId)
    .map((s) => ({
      id: `sale_${s.id}`,
      kind: 'sale',
      date: s.saleDate,
      createdAtMs: s.createdAtMs,
      concept: s.concept,
      category: s.category,
      method: s.paymentMethod,
      paymentType: s.paymentType,
      totalAmount: s.total,
      balanceDelta: s.creditAmount,
      note:
        s.paymentType === 'credito' && s.downPayment > 0
          ? `Enganche ${formatCurrency(s.downPayment)}`
          : undefined,
    }));

  const customerPayments: CustomerStatementEntry[] = payments
    .filter((p) => p.customerId === customerId)
    .map((p) => ({
      id: `payment_${p.id}`,
      kind: 'payment',
      date: p.paymentDate,
      createdAtMs: p.createdAtMs,
      concept: 'Abono registrado',
      method: p.method,
      totalAmount: p.amount,
      balanceDelta: -p.amount,
      note: p.note || undefined,
    }));

  return [...customerSales, ...customerPayments].sort((a, b) => {
    if (b.date !== a.date) return b.date.localeCompare(a.date);
    return b.createdAtMs - a.createdAtMs;
  });
}

export function normalizeWhatsAppPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) {
    return `52${digits}`;
  }
  return digits;
}

export function buildCustomerWhatsAppMessage(
  customer: Customer,
  sales: Sale[],
  payments: Payment[],
  referenceDate: Date = new Date(),
): string {
  const todayLabel = formatFullDate(getTodayDateString(referenceDate));
  const health = getCustomerCreditStatus(customer);

  const customerSales = sales
    .filter((s) => s.customerId === customer.id)
    .sort((a, b) => {
      if (b.saleDate !== a.saleDate) return b.saleDate.localeCompare(a.saleDate);
      return b.createdAtMs - a.createdAtMs;
    });

  const customerPayments = payments
    .filter((p) => p.customerId === customer.id)
    .sort((a, b) => {
      if (b.paymentDate !== a.paymentDate) return b.paymentDate.localeCompare(a.paymentDate);
      return b.createdAtMs - a.createdAtMs;
    });

  const totalPaid = roundMoney(customerPayments.reduce((acc, p) => acc + p.amount, 0));
  const maxEntries = 15;

  const lines: string[] = [
    `Hola *${customer.name}*, te compartimos tu estado de cuenta de *Original Kicks* (al ${todayLabel}):`,
    '',
    '*Resumen de cuenta*',
    `• Compras totales: ${formatCurrency(customer.totalPurchases)}`,
    `• Total abonado: ${formatCurrency(totalPaid)}`,
    `• Saldo pendiente: ${formatCurrency(customer.currentBalance)}`,
    `• Límite de crédito: ${formatCurrency(customer.creditLimit)} (Disponible: ${formatCurrency(health.availableCredit)})`,
    '',
    '*Compras registradas*',
  ];

  if (customerSales.length === 0) {
    lines.push('• Sin compras registradas');
  } else {
    for (const sale of customerSales.slice(0, maxEntries)) {
      const dateText = formatFullDate(sale.saleDate);
      const detail =
        sale.paymentType === 'credito'
          ? sale.downPayment > 0
            ? `Enganche: ${formatCurrency(sale.downPayment)} · Crédito: ${formatCurrency(sale.creditAmount)}`
            : `Crédito: ${formatCurrency(sale.creditAmount)}`
          : 'Contado';
      const items = getSaleItems(sale);
      const totals = getSaleTotals(sale);

      if (items.length === 1) {
        const item = items[0];
        const discountNote =
          item.discountEnabled && item.discountPercent > 0
            ? ` (Desc. ${formatDiscountPercent(item.discountPercent)}: -${formatCurrency(item.discountAmount)})`
            : '';
        lines.push(
          `• ${dateText} - ${item.concept}${discountNote} | Total: ${formatCurrency(sale.total)} (${detail})`,
        );
      } else {
        const discountSummary = totals.hasDiscount
          ? ` · Desc. -${formatCurrency(totals.discountTotal)}`
          : '';
        lines.push(
          `• ${dateText} - Compra (${items.length} artículos) | Total: ${formatCurrency(sale.total)}${discountSummary} (${detail})`,
        );
        for (const item of items) {
          const itemDiscount =
            item.discountEnabled && item.discountPercent > 0
              ? ` (-${formatDiscountPercent(item.discountPercent)})`
              : '';
          lines.push(
            `   ◦ ${item.quantity}x ${item.concept}${itemDiscount}: ${formatCurrency(item.lineTotal)}`,
          );
        }
      }
    }
    if (customerSales.length > maxEntries) {
      lines.push(`• (+${customerSales.length - maxEntries} compras anteriores)`);
    }
  }

  lines.push('', '*Abonos registrados*');

  if (customerPayments.length === 0) {
    lines.push('• Sin abonos registrados');
  } else {
    for (const payment of customerPayments.slice(0, maxEntries)) {
      const dateText = formatFullDate(payment.paymentDate);
      const methodLabel = PAYMENT_METHOD_LABELS[payment.method];
      const notePart = payment.note.trim() ? ` - ${payment.note.trim()}` : '';
      lines.push(
        `• ${dateText} - ${formatCurrency(payment.amount)} (${methodLabel}${notePart}) · Saldo: ${formatCurrency(payment.balanceAfter)}`,
      );
    }
    if (customerPayments.length > maxEntries) {
      lines.push(`• (+${customerPayments.length - maxEntries} abonos anteriores)`);
    }
  }

  lines.push('', '¡Gracias por tu preferencia!');
  return lines.join('\n');
}

export function buildCustomerWhatsAppUrl(
  customer: Customer,
  sales: Sale[],
  payments: Payment[],
  referenceDate: Date = new Date(),
): string | null {
  const phone = normalizeWhatsAppPhone(customer.phone);
  if (!phone) return null;
  const message = buildCustomerWhatsAppMessage(customer, sales, payments, referenceDate);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
