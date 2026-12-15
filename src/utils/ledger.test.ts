import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPaymentToCustomer,
  applySaleToCustomer,
  buildCategoryBreakdown,
  buildCustomerStatement,
  buildCustomerWhatsAppMessage,
  buildCustomerWhatsAppUrl,
  computeDashboardMetrics,
  computeSaleAmounts,
  getCustomerCreditStatus,
  isAllowedUserEmail,
  normalizeWhatsAppPhone,
  reversePaymentFromCustomer,
  reverseSaleFromCustomer,
  validateCustomerInput,
  validatePaymentInput,
  validateSaleInput,
} from './ledger';
import type { Customer, Payment, Sale } from '../types/store';

const baseCustomer: Customer = {
  id: 'cust_1',
  ownerId: 'demo',
  name: 'Sofía Ramírez',
  phone: '55 1234 5678',
  creditLimit: 5000,
  currentBalance: 1800,
  totalPurchases: 4200,
  notes: '',
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

test('computeSaleAmounts calculates cash and credit with down payment accurately', () => {
  const cash = computeSaleAmounts(2, 1250, 'contado', 0);
  assert.equal(cash.total, 2500);
  assert.equal(cash.downPayment, 2500);
  assert.equal(cash.creditAmount, 0);

  const credit = computeSaleAmounts(1, 3200, 'credito', 1000);
  assert.equal(credit.total, 3200);
  assert.equal(credit.downPayment, 1000);
  assert.equal(credit.creditAmount, 2200);
});

test('applySaleToCustomer and reverseSaleFromCustomer keep balance and purchases exact', () => {
  const afterSale = applySaleToCustomer(baseCustomer, 3200, 2200);
  assert.equal(afterSale.currentBalance, 4000);
  assert.equal(afterSale.totalPurchases, 7400);

  const updatedCustomer: Customer = { ...baseCustomer, ...afterSale };
  const reversed = reverseSaleFromCustomer(updatedCustomer, 3200, 2200);
  assert.equal(reversed.currentBalance, 1800);
  assert.equal(reversed.totalPurchases, 4200);
});

test('applyPaymentToCustomer and reversePaymentFromCustomer handle installment payments without negative balances', () => {
  assert.equal(applyPaymentToCustomer(baseCustomer, 800), 1000);
  assert.equal(applyPaymentToCustomer(baseCustomer, 1800), 0);
  assert.equal(applyPaymentToCustomer(baseCustomer, 2500), 0);
  assert.equal(reversePaymentFromCustomer({ ...baseCustomer, currentBalance: 1000 }, 800), 1800);
});

test('validateSaleInput rejects missing client on credit and full down payment on credit', () => {
  assert.ok(
    validateSaleInput({
      concept: '',
      category: 'tenis',
      quantity: 1,
      unitPrice: 2000,
      paymentType: 'contado',
      paymentMethod: 'efectivo',
      downPayment: 0,
      customerId: '',
      saleDate: '2026-12-15',
    }),
  );

  assert.ok(
    validateSaleInput({
      concept: 'Air Force 1',
      category: 'tenis',
      quantity: 1,
      unitPrice: 2600,
      paymentType: 'credito',
      paymentMethod: 'efectivo',
      downPayment: 500,
      customerId: '',
      saleDate: '2026-12-15',
    }),
  );

  assert.ok(
    validateSaleInput({
      concept: 'Air Force 1',
      category: 'tenis',
      quantity: 1,
      unitPrice: 2600,
      paymentType: 'credito',
      paymentMethod: 'efectivo',
      downPayment: 2600,
      customerId: 'cust_1',
      saleDate: '2026-12-15',
    }),
  );

  assert.equal(
    validateSaleInput({
      concept: 'Air Force 1',
      category: 'tenis',
      quantity: 1,
      unitPrice: 2600,
      paymentType: 'credito',
      paymentMethod: 'transferencia',
      downPayment: 600,
      customerId: 'cust_1',
      saleDate: '2026-12-15',
    }),
    null,
  );
});

test('validatePaymentInput rejects overpayment and zero amount', () => {
  assert.ok(
    validatePaymentInput(
      { customerId: 'cust_1', amount: 0, method: 'efectivo', note: '', paymentDate: '2026-12-15' },
      1800,
    ),
  );
  assert.ok(
    validatePaymentInput(
      { customerId: 'cust_1', amount: 1850, method: 'efectivo', note: '', paymentDate: '2026-12-15' },
      1800,
    ),
  );
  assert.equal(
    validatePaymentInput(
      { customerId: 'cust_1', amount: 1800, method: 'transferencia', note: 'Liquidación', paymentDate: '2026-12-15' },
      1800,
    ),
    null,
  );
});

test('validateCustomerInput enforces required fields and numeric limits', () => {
  assert.ok(validateCustomerInput({ name: '', phone: '5511223344', creditLimit: 3000, notes: '' }));
  assert.ok(validateCustomerInput({ name: 'Ana', phone: '', creditLimit: 3000, notes: '' }));
  assert.ok(validateCustomerInput({ name: 'Ana', phone: '5511223344', creditLimit: -100, notes: '' }));
  assert.equal(validateCustomerInput({ name: 'Ana', phone: '5511223344', creditLimit: 4000, notes: '' }), null);
});

test('getCustomerCreditStatus classifies customer credit health and paid percentage properly', () => {
  const fresh = getCustomerCreditStatus({ ...baseCustomer, totalPurchases: 0, currentBalance: 0 });
  assert.equal(fresh.status, 'al-corriente');
  assert.equal(fresh.paidPercent, 0);
  assert.equal(fresh.paidAmount, 0);

  const clean = getCustomerCreditStatus({ ...baseCustomer, currentBalance: 0 });
  assert.equal(clean.status, 'al-corriente');
  assert.equal(clean.paidPercent, 100);
  assert.equal(clean.paidAmount, 4200);
  assert.equal(clean.availableCredit, 5000);

  const active = getCustomerCreditStatus(baseCustomer);
  assert.equal(active.status, 'con-saldo');
  assert.equal(active.utilizationPercent, 36);
  assert.equal(active.paidPercent, 57);
  assert.equal(active.paidAmount, 2400);
  assert.equal(active.availableCredit, 3200);

  const unpaid = getCustomerCreditStatus({ ...baseCustomer, totalPurchases: 2000, currentBalance: 2000 });
  assert.equal(unpaid.paidPercent, 0);
  assert.equal(unpaid.paidAmount, 0);

  const maxed = getCustomerCreditStatus({ ...baseCustomer, totalPurchases: 6000, currentBalance: 5200 });
  assert.equal(maxed.status, 'limite-excedido');
  assert.equal(maxed.paidPercent, 13);
  assert.equal(maxed.availableCredit, 0);
});

test('computeDashboardMetrics, buildCategoryBreakdown, and buildCustomerStatement aggregate correctly', () => {
  const refDate = new Date(2026, 11, 15); // 2026-12-15
  const sales: Sale[] = [
    {
      id: 's1',
      ownerId: 'demo',
      concept: 'Nike Dunk Low',
      category: 'tenis',
      quantity: 1,
      unitPrice: 2800,
      total: 2800,
      paymentType: 'credito',
      paymentMethod: 'efectivo',
      downPayment: 800,
      creditAmount: 2000,
      customerId: 'cust_1',
      customerName: 'Sofía Ramírez',
      saleDate: '2026-12-14',
      createdAtMs: 2000,
    },
    {
      id: 's2',
      ownerId: 'demo',
      concept: 'Sudadera Oversize',
      category: 'ropa',
      quantity: 2,
      unitPrice: 600,
      total: 1200,
      paymentType: 'contado',
      paymentMethod: 'tarjeta',
      downPayment: 1200,
      creditAmount: 0,
      customerId: '',
      customerName: 'Público general',
      saleDate: '2026-12-15',
      createdAtMs: 3000,
    },
  ];
  const payments: Payment[] = [
    {
      id: 'p1',
      ownerId: 'demo',
      customerId: 'cust_1',
      customerName: 'Sofía Ramírez',
      amount: 500,
      method: 'transferencia',
      note: 'Primer abono',
      paymentDate: '2026-12-15',
      balanceAfter: 1500,
      createdAtMs: 4000,
    },
  ];
  const customers: Customer[] = [{ ...baseCustomer, currentBalance: 1500 }];

  const metrics = computeDashboardMetrics(sales, payments, customers, '7d', refDate);
  assert.equal(metrics.totalSales, 4000);
  assert.equal(metrics.salesCount, 2);
  assert.equal(metrics.cashCollected, 2000);
  assert.equal(metrics.paymentsCollected, 500);
  assert.equal(metrics.totalInflow, 2500);
  assert.equal(metrics.creditIssued, 2000);
  assert.equal(metrics.totalOutstandingBalance, 1500);
  assert.equal(metrics.averageTicket, 2000);
  assert.equal(metrics.creditSharePercent, 50);

  const breakdown = buildCategoryBreakdown(sales, '7d', refDate);
  assert.equal(breakdown[0].category, 'tenis');
  assert.equal(breakdown[0].sharePercent, 70);
  assert.equal(breakdown[1].category, 'ropa');
  assert.equal(breakdown[1].units, 2);

  const statement = buildCustomerStatement('cust_1', sales, payments);
  assert.equal(statement.length, 2);
  assert.equal(statement[0].kind, 'payment');
  assert.equal(statement[0].balanceDelta, -500);
  assert.equal(statement[1].kind, 'sale');
  assert.equal(statement[1].balanceDelta, 2000);
});

test('isAllowedUserEmail strictly permits only originalkicksags@gmail.com', () => {
  assert.equal(isAllowedUserEmail('originalkicksags@gmail.com'), true);
  assert.equal(isAllowedUserEmail('  OriginalKicksAgs@Gmail.com '), true);
  assert.equal(isAllowedUserEmail('other@gmail.com'), false);
  assert.equal(isAllowedUserEmail('originalkicksags@gmail.com.evil.com'), false);
  assert.equal(isAllowedUserEmail(''), false);
  assert.equal(isAllowedUserEmail(null), false);
  assert.equal(isAllowedUserEmail(undefined), false);
});

test('normalizeWhatsAppPhone formats Mexican 10-digit and international numbers cleanly', () => {
  assert.equal(normalizeWhatsAppPhone('449 123 4567'), '524491234567');
  assert.equal(normalizeWhatsAppPhone('(55) 4192-8831'), '525541928831');
  assert.equal(normalizeWhatsAppPhone('+52 449 123 4567'), '524491234567');
  assert.equal(normalizeWhatsAppPhone('---'), '');
});

test('buildCustomerWhatsAppMessage and URL include summary, purchases, payments, and dates', () => {
  const refDate = new Date(2026, 11, 15);
  const customerSales: Sale[] = [
    {
      id: 's1',
      ownerId: 'demo',
      concept: 'Nike Air Force 1',
      category: 'tenis',
      quantity: 1,
      unitPrice: 2800,
      total: 2800,
      paymentType: 'credito',
      paymentMethod: 'efectivo',
      downPayment: 800,
      creditAmount: 2000,
      customerId: 'cust_1',
      customerName: 'Sofía Ramírez',
      saleDate: '2026-12-10',
      createdAtMs: 1000,
    },
  ];
  const customerPayments: Payment[] = [
    {
      id: 'p1',
      ownerId: 'demo',
      customerId: 'cust_1',
      customerName: 'Sofía Ramírez',
      amount: 500,
      method: 'transferencia',
      note: 'Quincena',
      paymentDate: '2026-12-14',
      balanceAfter: 1800,
      createdAtMs: 2000,
    },
  ];

  const msg = buildCustomerWhatsAppMessage(baseCustomer, customerSales, customerPayments, refDate);
  assert.ok(msg.includes('Original Kicks'));
  assert.ok(msg.includes('Sofía Ramírez'));
  assert.ok(msg.includes('Saldo pendiente: $1,800.00'));
  assert.ok(msg.includes('Nike Air Force 1'));
  assert.ok(msg.includes('Enganche: $800.00'));
  assert.ok(msg.includes('Quincena'));
  assert.ok(msg.includes('2026'));

  const url = buildCustomerWhatsAppUrl(baseCustomer, customerSales, customerPayments, refDate);
  assert.ok(url?.startsWith('https://wa.me/525512345678?text='));
  assert.equal(
    buildCustomerWhatsAppUrl({ ...baseCustomer, phone: '   ' }, customerSales, customerPayments, refDate),
    null,
  );
});
