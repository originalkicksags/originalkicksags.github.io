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
  computeMultiItemSaleSummary,
  computePaymentEditMaxBalance,
  computeSaleAmounts,
  computeSaleItemAmounts,
  getCustomerCreditStatus,
  getSaleItems,
  getSaleTotals,
  isAllowedUserEmail,
  normalizeWhatsAppPhone,
  recomputeCustomerLedger,
  reversePaymentFromCustomer,
  reverseSaleFromCustomer,
  validateCustomerInput,
  validateMultiItemSaleInput,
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

test('computeSaleItemAmounts and computeMultiItemSaleSummary handle mixed discounted and non-discounted items', () => {
  const discountedItem = computeSaleItemAmounts({
    concept: 'Nike Dunk Low',
    category: 'tenis',
    quantity: 2,
    unitPrice: 2500,
    discountEnabled: true,
    discountPercent: 15,
  });
  assert.equal(discountedItem.subtotal, 5000);
  assert.equal(discountedItem.finalUnitPrice, 2125);
  assert.equal(discountedItem.lineTotal, 4250);
  assert.equal(discountedItem.discountAmount, 750);

  const regularItem = computeSaleItemAmounts({
    concept: 'Gorra New Era',
    category: 'accesorios',
    quantity: 1,
    unitPrice: 850,
    discountEnabled: false,
    discountPercent: 25, // ignored when discountEnabled is false
  });
  assert.equal(regularItem.discountPercent, 0);
  assert.equal(regularItem.finalUnitPrice, 850);
  assert.equal(regularItem.discountAmount, 0);
  assert.equal(regularItem.lineTotal, 850);

  const summary = computeMultiItemSaleSummary(
    [
      {
        concept: 'Nike Dunk Low',
        category: 'tenis',
        quantity: 2,
        unitPrice: 2500,
        discountEnabled: true,
        discountPercent: 15,
      },
      {
        concept: 'Gorra New Era',
        category: 'accesorios',
        quantity: 1,
        unitPrice: 850,
        discountEnabled: false,
        discountPercent: 0,
      },
    ],
    'credito',
    1100,
  );

  assert.equal(summary.totalQuantity, 3);
  assert.equal(summary.subtotal, 5850);
  assert.equal(summary.discountTotal, 750);
  assert.equal(summary.total, 5100);
  assert.equal(summary.downPayment, 1100);
  assert.equal(summary.creditAmount, 4000);
  assert.equal(summary.summaryConcept, 'Nike Dunk Low (+1 más)');
  assert.ok(summary.effectiveUnitPrice > 0);
});

test('validateMultiItemSaleInput validates per-item discounts, mixed 100% discounts, and credit rules', () => {
  // Invalid discount percentage when toggled on
  assert.ok(
    validateMultiItemSaleInput({
      items: [
        {
          concept: 'Air Force 1',
          category: 'tenis',
          quantity: 1,
          unitPrice: 2600,
          discountEnabled: true,
          discountPercent: 0,
        },
      ],
      paymentType: 'contado',
      paymentMethod: 'efectivo',
      downPayment: 0,
      customerId: '',
      saleDate: '2026-12-15',
    }),
  );

  // Rejects 100% discount on the only item (total would be $0)
  assert.ok(
    validateMultiItemSaleInput({
      items: [
        {
          concept: 'Calcetas',
          category: 'accesorios',
          quantity: 1,
          unitPrice: 200,
          discountEnabled: true,
          discountPercent: 100,
        },
      ],
      paymentType: 'contado',
      paymentMethod: 'efectivo',
      downPayment: 0,
      customerId: '',
      saleDate: '2026-12-15',
    }),
  );

  // Accepts a mixed sale where one item is 100% off (promo gift) and another has a positive price
  assert.equal(
    validateMultiItemSaleInput({
      items: [
        {
          concept: 'Jordan 4 Retro',
          category: 'tenis',
          quantity: 1,
          unitPrice: 4200,
          discountEnabled: true,
          discountPercent: 10,
        },
        {
          concept: 'Calcetas promo',
          category: 'accesorios',
          quantity: 1,
          unitPrice: 250,
          discountEnabled: true,
          discountPercent: 100,
        },
      ],
      paymentType: 'credito',
      paymentMethod: 'transferencia',
      downPayment: 780,
      customerId: 'cust_1',
      saleDate: '2026-12-15',
    }),
    null,
  );
});

test('getSaleItems, buildCategoryBreakdown, and WhatsApp formatting handle multi-item and legacy sales', () => {
  const refDate = new Date(2026, 11, 15);
  const summary = computeMultiItemSaleSummary(
    [
      {
        concept: 'Nike Air Max 90',
        category: 'tenis',
        quantity: 1,
        unitPrice: 3000,
        discountEnabled: true,
        discountPercent: 10,
      },
      {
        concept: 'Hoodie Streetwear',
        category: 'ropa',
        quantity: 2,
        unitPrice: 650,
        discountEnabled: false,
        discountPercent: 0,
      },
    ],
    'credito',
    1000,
  );

  const multiSale: Sale = {
    id: 'sale_multi',
    ownerId: 'demo',
    concept: summary.summaryConcept,
    category: summary.primaryCategory,
    quantity: summary.totalQuantity,
    unitPrice: summary.effectiveUnitPrice,
    subtotal: summary.subtotal,
    discountTotal: summary.discountTotal,
    items: summary.items,
    total: summary.total,
    paymentType: 'credito',
    paymentMethod: 'efectivo',
    downPayment: summary.downPayment,
    creditAmount: summary.creditAmount,
    customerId: 'cust_1',
    customerName: 'Sofía Ramírez',
    saleDate: '2026-12-15',
    createdAtMs: 5000,
  };

  const legacySale: Sale = {
    id: 'sale_legacy',
    ownerId: 'demo',
    concept: 'Mochila Urbana',
    category: 'accesorios',
    quantity: 1,
    unitPrice: 1000,
    total: 1000,
    paymentType: 'contado',
    paymentMethod: 'tarjeta',
    downPayment: 1000,
    creditAmount: 0,
    customerId: 'cust_1',
    customerName: 'Sofía Ramírez',
    saleDate: '2026-12-14',
    createdAtMs: 4000,
  };

  assert.equal(getSaleItems(legacySale).length, 1);
  assert.equal(getSaleTotals(legacySale).hasDiscount, false);
  assert.equal(getSaleTotals(multiSale).hasDiscount, true);
  assert.equal(getSaleTotals(multiSale).discountTotal, 300);

  const breakdown = buildCategoryBreakdown([multiSale, legacySale], '7d', refDate);
  const tenis = breakdown.find((b) => b.category === 'tenis')!;
  const ropa = breakdown.find((b) => b.category === 'ropa')!;
  const acc = breakdown.find((b) => b.category === 'accesorios')!;
  assert.equal(tenis.totalSales, 2700);
  assert.equal(ropa.totalSales, 1300);
  assert.equal(ropa.units, 2);
  assert.equal(acc.totalSales, 1000);

  const msg = buildCustomerWhatsAppMessage(baseCustomer, [multiSale], [], refDate);
  assert.ok(msg.includes('Compra (2 artículos)'));
  assert.ok(msg.includes('Nike Air Max 90 (-10%)'));
  assert.ok(msg.includes('2x Hoodie Streetwear'));
  assert.ok(msg.includes('Desc. -$300.00'));
});

test('recomputeCustomerLedger recalculates balance, totalPurchases, and all payment balanceAfter values on sale edit', () => {
  const customer: Customer = {
    ...baseCustomer,
    id: 'c1',
    currentBalance: 300,
    totalPurchases: 1200,
  };
  const s1: Sale = {
    id: 's1',
    ownerId: 'demo',
    concept: 'Nike Dunk',
    category: 'tenis',
    quantity: 1,
    unitPrice: 1200,
    total: 1200,
    paymentType: 'credito',
    paymentMethod: 'efectivo',
    downPayment: 200,
    creditAmount: 1000,
    customerId: 'c1',
    customerName: 'Sofía Ramírez',
    saleDate: '2026-12-01',
    createdAtMs: 1000,
  };
  const p1: Payment = {
    id: 'p1',
    ownerId: 'demo',
    customerId: 'c1',
    customerName: 'Sofía Ramírez',
    amount: 400,
    method: 'efectivo',
    note: 'Abono 1',
    paymentDate: '2026-12-05',
    balanceAfter: 600,
    createdAtMs: 2000,
  };
  const p2: Payment = {
    id: 'p2',
    ownerId: 'demo',
    customerId: 'c1',
    customerName: 'Sofía Ramírez',
    amount: 300,
    method: 'transferencia',
    note: 'Abono 2',
    paymentDate: '2026-12-10',
    balanceAfter: 300,
    createdAtMs: 3000,
  };

  // Edit s1: price increased to 1700, downPayment stayed 200 -> creditAmount becomes 1500
  const editedS1: Sale = { ...s1, unitPrice: 1700, total: 1700, creditAmount: 1500 };
  const result = recomputeCustomerLedger(customer, [s1], [p1, p2], [editedS1], [p1, p2]);

  assert.equal(result.totalPurchases, 1700);
  assert.equal(result.currentBalance, 800);
  assert.deepEqual(result.paymentBalanceUpdates, [
    { paymentId: 'p1', balanceAfter: 1100, changed: true },
    { paymentId: 'p2', balanceAfter: 800, changed: true },
  ]);
});

test('recomputeCustomerLedger handles payment edits, date reordering, and deletion accurately', () => {
  const customer: Customer = {
    ...baseCustomer,
    id: 'c1',
    currentBalance: 0,
    totalPurchases: 1000,
  };
  const s1: Sale = {
    id: 's1',
    ownerId: 'demo',
    concept: 'Air Max',
    category: 'tenis',
    quantity: 1,
    unitPrice: 1000,
    total: 1000,
    paymentType: 'credito',
    paymentMethod: 'efectivo',
    downPayment: 0,
    creditAmount: 1000,
    customerId: 'c1',
    customerName: 'Sofía Ramírez',
    saleDate: '2026-12-01',
    createdAtMs: 1000,
  };
  const p1: Payment = {
    id: 'p1',
    ownerId: 'demo',
    customerId: 'c1',
    customerName: 'Sofía Ramírez',
    amount: 400,
    method: 'efectivo',
    note: '',
    paymentDate: '2026-12-05',
    balanceAfter: 600,
    createdAtMs: 2000,
  };
  const p2: Payment = {
    id: 'p2',
    ownerId: 'demo',
    customerId: 'c1',
    customerName: 'Sofía Ramírez',
    amount: 600,
    method: 'efectivo',
    note: 'Liquida',
    paymentDate: '2026-12-10',
    balanceAfter: 0,
    createdAtMs: 3000,
  };

  // Even when customer balance is $0, editing p2 allows up to $600 and editing p1 allows up to $400
  assert.equal(computePaymentEditMaxBalance(customer, p2), 600);
  assert.equal(computePaymentEditMaxBalance(customer, p1), 400);

  // Reduce p1 from 400 to 250 and move p2 before p1 -> balance becomes 150, snapshots recalculate
  const editedP1: Payment = { ...p1, amount: 250 };
  const edited = recomputeCustomerLedger(customer, [s1], [p1, p2], [s1], [editedP1, p2]);
  assert.equal(edited.currentBalance, 150);
  assert.deepEqual(edited.paymentBalanceUpdates, [
    { paymentId: 'p1', balanceAfter: 750, changed: true },
    { paymentId: 'p2', balanceAfter: 150, changed: true },
  ]);

  // Delete p1 -> p2 balanceAfter shifts from 0 to 400
  const deleted = recomputeCustomerLedger(customer, [s1], [p1, p2], [s1], [p2]);
  assert.equal(deleted.currentBalance, 400);
  assert.deepEqual(deleted.paymentBalanceUpdates, [
    { paymentId: 'p2', balanceAfter: 400, changed: true },
  ]);
});

test('recomputeCustomerLedger handles sale reassignment between two customers and date before payment', () => {
  const custA: Customer = {
    ...baseCustomer,
    id: 'cA',
    name: 'Cliente A',
    currentBalance: 600,
    totalPurchases: 1000,
  };
  const custB: Customer = {
    ...baseCustomer,
    id: 'cB',
    name: 'Cliente B',
    currentBalance: 0,
    totalPurchases: 0,
  };
  const sale: Sale = {
    id: 's1',
    ownerId: 'demo',
    concept: 'Jordan 1',
    category: 'tenis',
    quantity: 1,
    unitPrice: 1000,
    total: 1000,
    paymentType: 'credito',
    paymentMethod: 'efectivo',
    downPayment: 0,
    creditAmount: 1000,
    customerId: 'cA',
    customerName: 'Cliente A',
    saleDate: '2026-12-01',
    createdAtMs: 1000,
  };
  const payA: Payment = {
    id: 'pA',
    ownerId: 'demo',
    customerId: 'cA',
    customerName: 'Cliente A',
    amount: 400,
    method: 'efectivo',
    note: '',
    paymentDate: '2026-12-05',
    balanceAfter: 600,
    createdAtMs: 2000,
  };

  // Reassign sale from cA to cB
  const movedSale: Sale = { ...sale, customerId: 'cB', customerName: 'Cliente B' };
  const resA = recomputeCustomerLedger(custA, [sale], [payA], [], [payA]);
  const resB = recomputeCustomerLedger(custB, [], [], [movedSale], []);

  assert.equal(resA.totalPurchases, 0);
  assert.equal(resA.currentBalance, 0);
  assert.deepEqual(resA.paymentBalanceUpdates, [
    { paymentId: 'pA', balanceAfter: 0, changed: true },
  ]);

  assert.equal(resB.totalPurchases, 1000);
  assert.equal(resB.currentBalance, 1000);

  // Move saleDate after paymentDate on cA -> net currentBalance remains 600 (1000 - 400)
  const backdatedPayResult = recomputeCustomerLedger(
    custA,
    [sale],
    [payA],
    [{ ...sale, saleDate: '2026-12-10' }],
    [payA],
  );
  assert.equal(backdatedPayResult.currentBalance, 600);
  assert.deepEqual(backdatedPayResult.paymentBalanceUpdates, [
    { paymentId: 'pA', balanceAfter: 0, changed: true },
  ]);
});


