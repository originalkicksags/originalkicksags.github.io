import {
  doc,
  serverTimestamp,
  writeBatch,
  deleteDoc,
  updateDoc,
  setDoc,
  type WriteBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/client';
import type { Customer, Payment, Sale } from '../types/store';
import { buildCompactCloudSeed, buildDemoDataset, type StoreDataset } from '../data/seedData';
import {
  generateEntityId,
  recomputeCustomerLedger,
  roundMoney,
} from '../utils/ledger';

const LOCAL_STORAGE_KEY = 'kicks_moda_local_store_v1';
const MAX_BATCH_OPS = 450;

export function loadLocalStore(): StoreDataset {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const initial = buildDemoDataset('local-demo');
      saveLocalStore(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as StoreDataset;
    if (
      Array.isArray(parsed.customers) &&
      Array.isArray(parsed.sales) &&
      Array.isArray(parsed.payments)
    ) {
      return parsed;
    }
  } catch {
    // Fallback to clean seed
  }
  const fallback = buildDemoDataset('local-demo');
  saveLocalStore(fallback);
  return fallback;
}

export function saveLocalStore(dataset: StoreDataset): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(dataset));
  } catch {
    // Ignore storage quota errors in restricted contexts
  }
}

export function resetLocalStore(): StoreDataset {
  const fresh = buildDemoDataset('local-demo');
  saveLocalStore(fresh);
  return fresh;
}

type BatchOp = (batch: WriteBatch) => void;

async function commitBatchedOps(ops: BatchOp[]): Promise<void> {
  if (ops.length === 0) return;
  for (let i = 0; i < ops.length; i += MAX_BATCH_OPS) {
    const slice = ops.slice(i, i + MAX_BATCH_OPS);
    const batch = writeBatch(db);
    for (const applyOp of slice) {
      applyOp(batch);
    }
    await batch.commit();
  }
}

function buildSaleDocumentFields(
  saleData: Omit<Sale, 'id' | 'ownerId' | 'createdAtMs'>,
  linkedCustomer: Customer | null,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    concept: saleData.concept.trim(),
    category: saleData.category,
    quantity: saleData.quantity,
    unitPrice: roundMoney(saleData.unitPrice),
    total: roundMoney(saleData.total),
    paymentType: saleData.paymentType,
    paymentMethod: saleData.paymentMethod,
    downPayment: roundMoney(saleData.downPayment),
    creditAmount: roundMoney(saleData.creditAmount),
    customerId: linkedCustomer ? linkedCustomer.id : '',
    customerName: linkedCustomer ? linkedCustomer.name : saleData.customerName,
    saleDate: saleData.saleDate,
  };

  if (typeof saleData.subtotal === 'number' && Number.isFinite(saleData.subtotal)) {
    payload.subtotal = roundMoney(saleData.subtotal);
  }
  if (typeof saleData.discountTotal === 'number' && Number.isFinite(saleData.discountTotal)) {
    payload.discountTotal = roundMoney(Math.max(0, saleData.discountTotal));
  }
  if (Array.isArray(saleData.items) && saleData.items.length > 0) {
    payload.items = saleData.items.map((item) => ({
      concept: item.concept.trim(),
      category: item.category,
      quantity: item.quantity,
      unitPrice: roundMoney(item.unitPrice),
      discountEnabled: Boolean(item.discountEnabled),
      discountPercent: roundMoney(Math.max(0, Math.min(100, item.discountPercent))),
      finalUnitPrice: roundMoney(Math.max(0, item.finalUnitPrice)),
      subtotal: roundMoney(item.subtotal),
      discountAmount: roundMoney(Math.max(0, item.discountAmount)),
      lineTotal: roundMoney(Math.max(0, item.lineTotal)),
    }));
  }

  return payload;
}

// --- Firestore Atomic Write Operations ---

export async function createCustomerFs(
  ownerId: string,
  payload: { name: string; phone: string; creditLimit: number; notes: string },
): Promise<string> {
  const customerId = generateEntityId('cust');
  const path = `customers/${customerId}`;
  try {
    await setDoc(doc(db, 'customers', customerId), {
      ownerId,
      name: payload.name.trim(),
      phone: payload.phone.trim(),
      creditLimit: roundMoney(payload.creditLimit),
      currentBalance: 0,
      totalPurchases: 0,
      notes: payload.notes.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return customerId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomerFs(
  customer: Customer,
  payload: { name: string; phone: string; creditLimit: number; notes: string },
  allSales: Sale[],
  allPayments: Payment[],
): Promise<void> {
  const path = `customers/${customer.id}`;
  const trimmedName = payload.name.trim();
  const nameChanged = trimmedName !== customer.name;
  try {
    if (!nameChanged) {
      await updateDoc(doc(db, 'customers', customer.id), {
        name: trimmedName,
        phone: payload.phone.trim(),
        creditLimit: roundMoney(payload.creditLimit),
        notes: payload.notes.trim(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const primaryOps: BatchOp[] = [
      (batch) =>
        batch.update(doc(db, 'customers', customer.id), {
          name: trimmedName,
          phone: payload.phone.trim(),
          creditLimit: roundMoney(payload.creditLimit),
          notes: payload.notes.trim(),
          updatedAt: serverTimestamp(),
        }),
    ];

    const linkedSales = allSales.filter(
      (s) => s.customerId === customer.id && s.customerName !== trimmedName,
    );
    const linkedPayments = allPayments.filter(
      (p) => p.customerId === customer.id && p.customerName !== trimmedName,
    );

    const extraOps: BatchOp[] = [
      ...linkedSales.map(
        (sale): BatchOp => (batch) =>
          batch.update(doc(db, 'sales', sale.id), {
            customerName: trimmedName,
            updatedAt: serverTimestamp(),
          }),
      ),
      ...linkedPayments.map(
        (payment): BatchOp => (batch) =>
          batch.update(doc(db, 'payments', payment.id), {
            customerName: trimmedName,
            updatedAt: serverTimestamp(),
          }),
      ),
    ];

    const combined = [...primaryOps, ...extraOps];
    if (combined.length <= MAX_BATCH_OPS) {
      await commitBatchedOps(combined);
    } else {
      // Keep customer update in the first chunk; repeat customer updatedAt touch in any overflow chunk
      // so Firestore rules' isCustomerSyncedAfter(customerId) passes on every chunk.
      await commitBatchedOps(combined.slice(0, MAX_BATCH_OPS));
      for (let i = MAX_BATCH_OPS; i < combined.length; i += MAX_BATCH_OPS - 1) {
        const chunk = combined.slice(i, i + MAX_BATCH_OPS - 1);
        await commitBatchedOps([primaryOps[0], ...chunk]);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCustomerFs(customerId: string): Promise<void> {
  const path = `customers/${customerId}`;
  try {
    await deleteDoc(doc(db, 'customers', customerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSaleFs(
  ownerId: string,
  saleData: Omit<Sale, 'id' | 'ownerId' | 'createdAtMs'>,
  linkedCustomer: Customer | null,
  allSales: Sale[],
  allPayments: Payment[],
): Promise<string> {
  const saleId = generateEntityId('sale');
  const path = `sales/${saleId}`;
  try {
    const ops: BatchOp[] = [];
    const saleRef = doc(db, 'sales', saleId);
    const saleFields = buildSaleDocumentFields(saleData, linkedCustomer);

    ops.push((batch) =>
      batch.set(saleRef, {
        ownerId,
        ...saleFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );

    if (linkedCustomer) {
      const prevSales = allSales.filter((s) => s.customerId === linkedCustomer.id);
      const custPayments = allPayments.filter((p) => p.customerId === linkedCustomer.id);
      const newVirtualSale: Sale = {
        ...saleData,
        id: saleId,
        ownerId,
        customerId: linkedCustomer.id,
        customerName: linkedCustomer.name,
        createdAtMs: Date.now(),
      };
      const ledger = recomputeCustomerLedger(
        linkedCustomer,
        prevSales,
        custPayments,
        [...prevSales, newVirtualSale],
        custPayments,
      );

      ops.push((batch) =>
        batch.update(doc(db, 'customers', linkedCustomer.id), {
          currentBalance: ledger.currentBalance,
          totalPurchases: ledger.totalPurchases,
          updatedAt: serverTimestamp(),
        }),
      );

      for (const upd of ledger.paymentBalanceUpdates) {
        if (!upd.changed) continue;
        ops.push((batch) =>
          batch.update(doc(db, 'payments', upd.paymentId), {
            balanceAfter: upd.balanceAfter,
            updatedAt: serverTimestamp(),
          }),
        );
      }
    }

    await commitBatchedOps(ops);
    return saleId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSaleFs(
  oldSale: Sale,
  nextSaleData: Omit<Sale, 'id' | 'ownerId' | 'createdAtMs'>,
  oldCustomer: Customer | null,
  newCustomer: Customer | null,
  allSales: Sale[],
  allPayments: Payment[],
): Promise<void> {
  const path = `sales/${oldSale.id}`;
  try {
    const ops: BatchOp[] = [];
    const saleRef = doc(db, 'sales', oldSale.id);
    const saleFields = buildSaleDocumentFields(nextSaleData, newCustomer);

    ops.push((batch) =>
      batch.update(saleRef, {
        ...saleFields,
        updatedAt: serverTimestamp(),
      }),
    );

    const updatedSaleRecord: Sale = {
      ...oldSale,
      ...nextSaleData,
      customerId: newCustomer ? newCustomer.id : '',
      customerName: newCustomer ? newCustomer.name : nextSaleData.customerName,
    };

    const nextAllSales = allSales.map((s) => (s.id === oldSale.id ? updatedSaleRecord : s));

    const affectedCustomers: Customer[] = [];
    if (oldCustomer) affectedCustomers.push(oldCustomer);
    if (newCustomer && newCustomer.id !== oldCustomer?.id) {
      affectedCustomers.push(newCustomer);
    }

    for (const cust of affectedCustomers) {
      const prevSales = allSales.filter((s) => s.customerId === cust.id);
      const nextSales = nextAllSales.filter((s) => s.customerId === cust.id);
      const custPayments = allPayments.filter((p) => p.customerId === cust.id);

      const ledger = recomputeCustomerLedger(
        cust,
        prevSales,
        custPayments,
        nextSales,
        custPayments,
      );

      ops.push((batch) =>
        batch.update(doc(db, 'customers', cust.id), {
          currentBalance: ledger.currentBalance,
          totalPurchases: ledger.totalPurchases,
          updatedAt: serverTimestamp(),
        }),
      );

      for (const upd of ledger.paymentBalanceUpdates) {
        if (!upd.changed) continue;
        ops.push((batch) =>
          batch.update(doc(db, 'payments', upd.paymentId), {
            balanceAfter: upd.balanceAfter,
            updatedAt: serverTimestamp(),
          }),
        );
      }
    }

    await commitBatchedOps(ops);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSaleFs(
  sale: Sale,
  linkedCustomer: Customer | null,
  allSales: Sale[],
  allPayments: Payment[],
): Promise<void> {
  const path = `sales/${sale.id}`;
  try {
    const ops: BatchOp[] = [
      (batch) => batch.delete(doc(db, 'sales', sale.id)),
    ];

    if (linkedCustomer) {
      const prevSales = allSales.filter((s) => s.customerId === linkedCustomer.id);
      const nextSales = prevSales.filter((s) => s.id !== sale.id);
      const custPayments = allPayments.filter((p) => p.customerId === linkedCustomer.id);

      const ledger = recomputeCustomerLedger(
        linkedCustomer,
        prevSales,
        custPayments,
        nextSales,
        custPayments,
      );

      ops.push((batch) =>
        batch.update(doc(db, 'customers', linkedCustomer.id), {
          currentBalance: ledger.currentBalance,
          totalPurchases: ledger.totalPurchases,
          updatedAt: serverTimestamp(),
        }),
      );

      for (const upd of ledger.paymentBalanceUpdates) {
        if (!upd.changed) continue;
        ops.push((batch) =>
          batch.update(doc(db, 'payments', upd.paymentId), {
            balanceAfter: upd.balanceAfter,
            updatedAt: serverTimestamp(),
          }),
        );
      }
    }

    await commitBatchedOps(ops);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createPaymentFs(
  ownerId: string,
  paymentData: Omit<Payment, 'id' | 'ownerId' | 'balanceAfter' | 'createdAtMs'>,
  customer: Customer,
  allSales: Sale[],
  allPayments: Payment[],
): Promise<string> {
  const paymentId = generateEntityId('pay');
  const path = `payments/${paymentId}`;
  try {
    const custSales = allSales.filter((s) => s.customerId === customer.id);
    const prevPayments = allPayments.filter((p) => p.customerId === customer.id);
    const newVirtualPayment: Payment = {
      id: paymentId,
      ownerId,
      customerId: customer.id,
      customerName: customer.name,
      amount: roundMoney(paymentData.amount),
      method: paymentData.method,
      note: paymentData.note.trim(),
      paymentDate: paymentData.paymentDate,
      balanceAfter: -1, // Force lookup of newly calculated value
      createdAtMs: Date.now(),
    };

    const ledger = recomputeCustomerLedger(
      customer,
      custSales,
      prevPayments,
      custSales,
      [...prevPayments, newVirtualPayment],
    );

    const newPaymentBalanceAfter =
      ledger.paymentBalanceUpdates.find((u) => u.paymentId === paymentId)?.balanceAfter ?? 0;

    const ops: BatchOp[] = [
      (batch) =>
        batch.set(doc(db, 'payments', paymentId), {
          ownerId,
          customerId: customer.id,
          customerName: customer.name,
          amount: roundMoney(paymentData.amount),
          method: paymentData.method,
          note: paymentData.note.trim(),
          paymentDate: paymentData.paymentDate,
          balanceAfter: newPaymentBalanceAfter,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      (batch) =>
        batch.update(doc(db, 'customers', customer.id), {
          currentBalance: ledger.currentBalance,
          updatedAt: serverTimestamp(),
        }),
    ];

    for (const upd of ledger.paymentBalanceUpdates) {
      if (upd.paymentId === paymentId || !upd.changed) continue;
      ops.push((batch) =>
        batch.update(doc(db, 'payments', upd.paymentId), {
          balanceAfter: upd.balanceAfter,
          updatedAt: serverTimestamp(),
        }),
      );
    }

    await commitBatchedOps(ops);
    return paymentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePaymentFs(
  oldPayment: Payment,
  nextPaymentData: Omit<Payment, 'id' | 'ownerId' | 'balanceAfter' | 'createdAtMs'>,
  oldCustomer: Customer | null,
  newCustomer: Customer,
  allSales: Sale[],
  allPayments: Payment[],
): Promise<void> {
  const path = `payments/${oldPayment.id}`;
  try {
    const ops: BatchOp[] = [];
    const updatedPaymentRecord: Payment = {
      ...oldPayment,
      customerId: newCustomer.id,
      customerName: newCustomer.name,
      amount: roundMoney(nextPaymentData.amount),
      method: nextPaymentData.method,
      note: nextPaymentData.note.trim(),
      paymentDate: nextPaymentData.paymentDate,
    };

    const nextAllPayments = allPayments.map((p) =>
      p.id === oldPayment.id ? updatedPaymentRecord : p,
    );

    const affectedCustomers: Customer[] = [];
    if (oldCustomer && oldCustomer.id !== newCustomer.id) {
      affectedCustomers.push(oldCustomer);
    }
    affectedCustomers.push(newCustomer);

    let editedPaymentBalanceAfter = 0;

    for (const cust of affectedCustomers) {
      const custSales = allSales.filter((s) => s.customerId === cust.id);
      const prevPayments = allPayments.filter((p) => p.customerId === cust.id);
      const nextPayments = nextAllPayments.filter((p) => p.customerId === cust.id);

      const ledger = recomputeCustomerLedger(
        cust,
        custSales,
        prevPayments,
        custSales,
        nextPayments,
      );

      ops.push((batch) =>
        batch.update(doc(db, 'customers', cust.id), {
          currentBalance: ledger.currentBalance,
          updatedAt: serverTimestamp(),
        }),
      );

      for (const upd of ledger.paymentBalanceUpdates) {
        if (upd.paymentId === oldPayment.id) {
          editedPaymentBalanceAfter = upd.balanceAfter;
          continue;
        }
        if (!upd.changed) continue;
        ops.push((batch) =>
          batch.update(doc(db, 'payments', upd.paymentId), {
            balanceAfter: upd.balanceAfter,
            updatedAt: serverTimestamp(),
          }),
        );
      }
    }

    ops.unshift((batch) =>
      batch.update(doc(db, 'payments', oldPayment.id), {
        customerId: newCustomer.id,
        customerName: newCustomer.name,
        amount: roundMoney(nextPaymentData.amount),
        method: nextPaymentData.method,
        note: nextPaymentData.note.trim(),
        paymentDate: nextPaymentData.paymentDate,
        balanceAfter: editedPaymentBalanceAfter,
        updatedAt: serverTimestamp(),
      }),
    );

    await commitBatchedOps(ops);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePaymentFs(
  payment: Payment,
  customer: Customer | null,
  allSales: Sale[],
  allPayments: Payment[],
): Promise<void> {
  const path = `payments/${payment.id}`;
  try {
    const ops: BatchOp[] = [
      (batch) => batch.delete(doc(db, 'payments', payment.id)),
    ];

    if (customer) {
      const custSales = allSales.filter((s) => s.customerId === customer.id);
      const prevPayments = allPayments.filter((p) => p.customerId === customer.id);
      const nextPayments = prevPayments.filter((p) => p.id !== payment.id);

      const ledger = recomputeCustomerLedger(
        customer,
        custSales,
        prevPayments,
        custSales,
        nextPayments,
      );

      ops.push((batch) =>
        batch.update(doc(db, 'customers', customer.id), {
          currentBalance: ledger.currentBalance,
          updatedAt: serverTimestamp(),
        }),
      );

      for (const upd of ledger.paymentBalanceUpdates) {
        if (!upd.changed) continue;
        ops.push((batch) =>
          batch.update(doc(db, 'payments', upd.paymentId), {
            balanceAfter: upd.balanceAfter,
            updatedAt: serverTimestamp(),
          }),
        );
      }
    }

    await commitBatchedOps(ops);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleDataFs(ownerId: string): Promise<void> {
  const seed = buildCompactCloudSeed(ownerId);
  try {
    const batch = writeBatch(db);
    const idMap = new Map<string, string>();

    for (const c of seed.customers) {
      const newId = generateEntityId('cust');
      idMap.set(c.id, newId);
      batch.set(doc(db, 'customers', newId), {
        ownerId,
        name: c.name,
        phone: c.phone,
        creditLimit: roundMoney(c.creditLimit),
        currentBalance: roundMoney(c.currentBalance),
        totalPurchases: roundMoney(c.totalPurchases),
        notes: c.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const s of seed.sales) {
      const newSaleId = generateEntityId('sale');
      const mappedCustomerId = s.customerId ? (idMap.get(s.customerId) ?? '') : '';
      batch.set(doc(db, 'sales', newSaleId), {
        ownerId,
        concept: s.concept,
        category: s.category,
        quantity: s.quantity,
        unitPrice: roundMoney(s.unitPrice),
        total: roundMoney(s.total),
        paymentType: s.paymentType,
        paymentMethod: s.paymentMethod,
        downPayment: roundMoney(s.downPayment),
        creditAmount: roundMoney(s.creditAmount),
        customerId: mappedCustomerId,
        customerName: s.customerName,
        saleDate: s.saleDate,
        createdAt: serverTimestamp(),
      });
    }

    for (const p of seed.payments) {
      const mappedCustomerId = idMap.get(p.customerId);
      if (!mappedCustomerId) continue;
      const newPayId = generateEntityId('pay');
      batch.set(doc(db, 'payments', newPayId), {
        ownerId,
        customerId: mappedCustomerId,
        customerName: p.customerName,
        amount: roundMoney(p.amount),
        method: p.method,
        note: p.note,
        paymentDate: p.paymentDate,
        balanceAfter: roundMoney(p.balanceAfter),
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}
