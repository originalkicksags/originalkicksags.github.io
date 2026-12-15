import {
  doc,
  serverTimestamp,
  writeBatch,
  deleteDoc,
  updateDoc,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/client';
import type { Customer, Payment, Sale } from '../types/store';
import { buildCompactCloudSeed, buildDemoDataset, type StoreDataset } from '../data/seedData';
import {
  applyPaymentToCustomer,
  applySaleToCustomer,
  generateEntityId,
  reversePaymentFromCustomer,
  reverseSaleFromCustomer,
  roundMoney,
} from '../utils/ledger';

const LOCAL_STORAGE_KEY = 'kicks_moda_local_store_v1';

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
  customerId: string,
  payload: { name: string; phone: string; creditLimit: number; notes: string },
): Promise<void> {
  const path = `customers/${customerId}`;
  try {
    await updateDoc(doc(db, 'customers', customerId), {
      name: payload.name.trim(),
      phone: payload.phone.trim(),
      creditLimit: roundMoney(payload.creditLimit),
      notes: payload.notes.trim(),
      updatedAt: serverTimestamp(),
    });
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
): Promise<string> {
  const saleId = generateEntityId('sale');
  const path = `sales/${saleId}`;
  try {
    const batch = writeBatch(db);
    const saleRef = doc(db, 'sales', saleId);

    const saleDocPayload: Record<string, unknown> = {
      ownerId,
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
      createdAt: serverTimestamp(),
    };

    if (typeof saleData.subtotal === 'number' && Number.isFinite(saleData.subtotal)) {
      saleDocPayload.subtotal = roundMoney(saleData.subtotal);
    }
    if (typeof saleData.discountTotal === 'number' && Number.isFinite(saleData.discountTotal)) {
      saleDocPayload.discountTotal = roundMoney(Math.max(0, saleData.discountTotal));
    }
    if (Array.isArray(saleData.items) && saleData.items.length > 0) {
      saleDocPayload.items = saleData.items.map((item) => ({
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

    batch.set(saleRef, saleDocPayload);

    if (linkedCustomer) {
      const updated = applySaleToCustomer(linkedCustomer, saleData.total, saleData.creditAmount);
      const custRef = doc(db, 'customers', linkedCustomer.id);
      batch.update(custRef, {
        currentBalance: updated.currentBalance,
        totalPurchases: updated.totalPurchases,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return saleId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSaleFs(sale: Sale, linkedCustomer: Customer | null): Promise<void> {
  const path = `sales/${sale.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'sales', sale.id));

    if (linkedCustomer) {
      const reverted = reverseSaleFromCustomer(linkedCustomer, sale.total, sale.creditAmount);
      batch.update(doc(db, 'customers', linkedCustomer.id), {
        currentBalance: reverted.currentBalance,
        totalPurchases: reverted.totalPurchases,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createPaymentFs(
  ownerId: string,
  paymentData: Omit<Payment, 'id' | 'ownerId' | 'balanceAfter' | 'createdAtMs'>,
  customer: Customer,
): Promise<string> {
  const paymentId = generateEntityId('pay');
  const path = `payments/${paymentId}`;
  try {
    const newBalance = applyPaymentToCustomer(customer, paymentData.amount);
    const batch = writeBatch(db);

    batch.set(doc(db, 'payments', paymentId), {
      ownerId,
      customerId: customer.id,
      customerName: customer.name,
      amount: roundMoney(paymentData.amount),
      method: paymentData.method,
      note: paymentData.note.trim(),
      paymentDate: paymentData.paymentDate,
      balanceAfter: newBalance,
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'customers', customer.id), {
      currentBalance: newBalance,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return paymentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePaymentFs(payment: Payment, customer: Customer | null): Promise<void> {
  const path = `payments/${payment.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'payments', payment.id));

    if (customer) {
      const restored = reversePaymentFromCustomer(customer, payment.amount);
      batch.update(doc(db, 'customers', customer.id), {
        currentBalance: restored,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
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
