import type { Customer, Payment, Sale } from '../types/store';
import { offsetDateString } from '../utils/ledger';

export interface StoreDataset {
  customers: Customer[];
  sales: Sale[];
  payments: Payment[];
}

export function buildDemoDataset(ownerId: string = 'local-demo'): StoreDataset {
  const now = Date.now();
  const day = 86_400_000;

  const customers: Customer[] = [
    {
      id: 'cust_sofia',
      ownerId,
      name: 'Sofía Ramírez',
      phone: '55 4192 8831',
      creditLimit: 6000,
      currentBalance: 2450,
      totalPurchases: 5950,
      notes: 'Abona quincenalmente por transferencia.',
      createdAtMs: now - 25 * day,
      updatedAtMs: now - 1 * day,
    },
    {
      id: 'cust_carlos',
      ownerId,
      name: 'Carlos Mendoza',
      phone: '55 3810 4429',
      creditLimit: 5000,
      currentBalance: 3200,
      totalPurchases: 5200,
      notes: 'Cliente frecuente de tenis deportivos.',
      createdAtMs: now - 22 * day,
      updatedAtMs: now - 2 * day,
    },
    {
      id: 'cust_valeria',
      ownerId,
      name: 'Valeria Ortiz',
      phone: '55 7721 0954',
      creditLimit: 4000,
      currentBalance: 1350,
      totalPurchases: 3650,
      notes: 'Prefiere avisos por WhatsApp.',
      createdAtMs: now - 18 * day,
      updatedAtMs: now - 3 * day,
    },
    {
      id: 'cust_mateo',
      ownerId,
      name: 'Mateo Navarro',
      phone: '55 6029 1173',
      creditLimit: 3500,
      currentBalance: 3500,
      totalPurchases: 4300,
      notes: 'Límite de crédito al 100%, liquidar antes de nueva venta.',
      createdAtMs: now - 14 * day,
      updatedAtMs: now - 4 * day,
    },
    {
      id: 'cust_fernanda',
      ownerId,
      name: 'Fernanda Cruz',
      phone: '55 2945 7710',
      creditLimit: 5000,
      currentBalance: 0,
      totalPurchases: 2890,
      notes: 'Excelente historial, siempre liquida a tiempo.',
      createdAtMs: now - 20 * day,
      updatedAtMs: now - 5 * day,
    },
    {
      id: 'cust_javier',
      ownerId,
      name: 'Javier Delgado',
      phone: '55 9183 6620',
      creditLimit: 4500,
      currentBalance: 900,
      totalPurchases: 2400,
      notes: 'Pasa los sábados en efectivo.',
      createdAtMs: now - 10 * day,
      updatedAtMs: now - 2 * day,
    },
  ];

  const sales: Sale[] = [
    {
      id: 'sale_01',
      ownerId,
      concept: 'Nike Air Force 1 Blanco Talla 26',
      category: 'tenis',
      quantity: 1,
      unitPrice: 2750,
      total: 2750,
      paymentType: 'credito',
      paymentMethod: 'transferencia',
      downPayment: 750,
      creditAmount: 2000,
      customerId: 'cust_sofia',
      customerName: 'Sofía Ramírez',
      saleDate: offsetDateString(-1),
      createdAtMs: now - 1 * day,
    },
    {
      id: 'sale_02',
      ownerId,
      concept: 'Sudadera Oversize Algodón Negro',
      category: 'ropa',
      quantity: 1,
      unitPrice: 1290,
      total: 1290,
      paymentType: 'contado',
      paymentMethod: 'tarjeta',
      downPayment: 1290,
      creditAmount: 0,
      customerId: '',
      customerName: 'Público general',
      saleDate: offsetDateString(0),
      createdAtMs: now - 3_600_000 * 4,
    },
    {
      id: 'sale_03',
      ownerId,
      concept: 'Gorra New Era 9FORTY + Calcetas Pack',
      category: 'accesorios',
      quantity: 1,
      unitPrice: 890,
      total: 890,
      paymentType: 'contado',
      paymentMethod: 'efectivo',
      downPayment: 890,
      creditAmount: 0,
      customerId: '',
      customerName: 'Público general',
      saleDate: offsetDateString(0),
      createdAtMs: now - 3_600_000 * 2,
    },
    {
      id: 'sale_04',
      ownerId,
      concept: 'Adidas Campus 00s Gris Talla 28',
      category: 'tenis',
      quantity: 1,
      unitPrice: 2900,
      total: 2900,
      paymentType: 'credito',
      paymentMethod: 'efectivo',
      downPayment: 500,
      creditAmount: 2400,
      customerId: 'cust_carlos',
      customerName: 'Carlos Mendoza',
      saleDate: offsetDateString(-2),
      createdAtMs: now - 2 * day,
    },
    {
      id: 'sale_05',
      ownerId,
      concept: 'Chamarra Denim Vintage Lavado Claro',
      category: 'ropa',
      quantity: 1,
      unitPrice: 1850,
      total: 1850,
      paymentType: 'credito',
      paymentMethod: 'transferencia',
      downPayment: 500,
      creditAmount: 1350,
      customerId: 'cust_valeria',
      customerName: 'Valeria Ortiz',
      saleDate: offsetDateString(-3),
      createdAtMs: now - 3 * day,
    },
    {
      id: 'sale_06',
      ownerId,
      concept: 'New Balance 550 Blanco/Verde Talla 27.5',
      category: 'tenis',
      quantity: 1,
      unitPrice: 3500,
      total: 3500,
      paymentType: 'credito',
      paymentMethod: 'efectivo',
      downPayment: 0,
      creditAmount: 3500,
      customerId: 'cust_mateo',
      customerName: 'Mateo Navarro',
      saleDate: offsetDateString(-4),
      createdAtMs: now - 4 * day,
    },
    {
      id: 'sale_07',
      ownerId,
      concept: 'Bolso Crossbody Urbano Piel Sintética',
      category: 'accesorios',
      quantity: 1,
      unitPrice: 1150,
      total: 1150,
      paymentType: 'contado',
      paymentMethod: 'transferencia',
      downPayment: 1150,
      creditAmount: 0,
      customerId: 'cust_fernanda',
      customerName: 'Fernanda Cruz',
      saleDate: offsetDateString(-5),
      createdAtMs: now - 5 * day,
    },
    {
      id: 'sale_08',
      ownerId,
      concept: 'Playera Boxy Fit Estampado Streetwear',
      category: 'ropa',
      quantity: 2,
      unitPrice: 550,
      total: 1100,
      paymentType: 'contado',
      paymentMethod: 'efectivo',
      downPayment: 1100,
      creditAmount: 0,
      customerId: '',
      customerName: 'Público general',
      saleDate: offsetDateString(-5),
      createdAtMs: now - 5 * day - 10_000,
    },
    {
      id: 'sale_09',
      ownerId,
      concept: 'Puma Suede Classic Negro Talla 27',
      category: 'tenis',
      quantity: 1,
      unitPrice: 2400,
      total: 2400,
      paymentType: 'credito',
      paymentMethod: 'efectivo',
      downPayment: 600,
      creditAmount: 1800,
      customerId: 'cust_javier',
      customerName: 'Javier Delgado',
      saleDate: offsetDateString(-6),
      createdAtMs: now - 6 * day,
    },
    {
      id: 'sale_10',
      ownerId,
      concept: 'Conjunto Deportivo Cargo + Hoodie',
      category: 'ropa',
      quantity: 1,
      unitPrice: 2300,
      total: 2300,
      paymentType: 'credito',
      paymentMethod: 'tarjeta',
      downPayment: 500,
      creditAmount: 1800,
      customerId: 'cust_carlos',
      customerName: 'Carlos Mendoza',
      saleDate: offsetDateString(-10),
      createdAtMs: now - 10 * day,
    },
    {
      id: 'sale_11',
      ownerId,
      concept: 'Lentes de Sol Acetato + Cinturón',
      category: 'accesorios',
      quantity: 1,
      unitPrice: 1450,
      total: 1450,
      paymentType: 'credito',
      paymentMethod: 'efectivo',
      downPayment: 0,
      creditAmount: 1450,
      customerId: 'cust_sofia',
      customerName: 'Sofía Ramírez',
      saleDate: offsetDateString(-12),
      createdAtMs: now - 12 * day,
    },
    {
      id: 'sale_12',
      ownerId,
      concept: 'Vans Old Skool Clásico Talla 25',
      category: 'tenis',
      quantity: 1,
      unitPrice: 1740,
      total: 1740,
      paymentType: 'contado',
      paymentMethod: 'tarjeta',
      downPayment: 1740,
      creditAmount: 0,
      customerId: 'cust_fernanda',
      customerName: 'Fernanda Cruz',
      saleDate: offsetDateString(-14),
      createdAtMs: now - 14 * day,
    },
  ];

  const payments: Payment[] = [
    {
      id: 'pay_01',
      ownerId,
      customerId: 'cust_sofia',
      customerName: 'Sofía Ramírez',
      amount: 1000,
      method: 'transferencia',
      note: 'Abono quincena SPEI',
      paymentDate: offsetDateString(-1),
      balanceAfter: 2450,
      createdAtMs: now - 1 * day + 60_000,
    },
    {
      id: 'pay_02',
      ownerId,
      customerId: 'cust_carlos',
      customerName: 'Carlos Mendoza',
      amount: 1000,
      method: 'efectivo',
      note: 'Abono parcial en caja',
      paymentDate: offsetDateString(-2),
      balanceAfter: 3200,
      createdAtMs: now - 2 * day + 60_000,
    },
    {
      id: 'pay_03',
      ownerId,
      customerId: 'cust_javier',
      customerName: 'Javier Delgado',
      amount: 900,
      method: 'efectivo',
      note: 'Primer abono semanal',
      paymentDate: offsetDateString(-2),
      balanceAfter: 900,
      createdAtMs: now - 2 * day + 120_000,
    },
    {
      id: 'pay_04',
      ownerId,
      customerId: 'cust_valeria',
      customerName: 'Valeria Ortiz',
      amount: 650,
      method: 'transferencia',
      note: 'Liquidación nota anterior',
      paymentDate: offsetDateString(-6),
      balanceAfter: 0,
      createdAtMs: now - 6 * day + 60_000,
    },
  ];

  return { customers, sales, payments };
}

/**
 * Compact 9-document sample dataset (<= 10 docs) for one-click cloud seeding.
 */
export function buildCompactCloudSeed(ownerId: string): StoreDataset {
  const full = buildDemoDataset(ownerId);
  const customers = full.customers.slice(0, 3);
  const allowedIds = new Set(customers.map((c) => c.id));
  const sales = full.sales.filter((s) => s.customerId === '' || allowedIds.has(s.customerId)).slice(0, 4);
  const payments = full.payments.filter((p) => allowedIds.has(p.customerId)).slice(0, 2);

  // Recompute customer balances cleanly from the compact subset
  const byId = new Map<string, Customer>();
  for (const c of customers) {
    byId.set(c.id, { ...c, currentBalance: 0, totalPurchases: 0 });
  }
  for (const s of sales) {
    if (s.customerId && byId.has(s.customerId)) {
      const cust = byId.get(s.customerId)!;
      cust.totalPurchases += s.total;
      cust.currentBalance += s.creditAmount;
    }
  }
  const adjustedPayments: Payment[] = [];
  for (const p of payments) {
    const cust = byId.get(p.customerId);
    if (!cust || cust.currentBalance <= 0) continue;
    const amt = Math.min(p.amount, cust.currentBalance);
    cust.currentBalance = Math.max(0, cust.currentBalance - amt);
    adjustedPayments.push({ ...p, amount: amt, balanceAfter: cust.currentBalance });
  }

  return {
    customers: Array.from(byId.values()),
    sales,
    payments: adjustedPayments,
  };
}
