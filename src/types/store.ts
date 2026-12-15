export type ProductCategory = 'tenis' | 'ropa' | 'accesorios';

export type PaymentType = 'contado' | 'credito';

export type PaymentMethod = 'efectivo' | 'tarjeta' | 'transferencia';

export type DashboardPeriod = '7d' | '30d' | 'all';

export type AppSection = 'dashboard' | 'ventas' | 'clientes' | 'abonos';

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  creditLimit: number;
  currentBalance: number;
  totalPurchases: number;
  notes: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SaleItem {
  concept: string;
  category: ProductCategory;
  quantity: number;
  unitPrice: number;
  discountEnabled: boolean;
  discountPercent: number;
  finalUnitPrice: number;
  subtotal: number;
  discountAmount: number;
  lineTotal: number;
}

export interface Sale {
  id: string;
  ownerId: string;
  concept: string;
  category: ProductCategory;
  quantity: number;
  unitPrice: number;
  subtotal?: number;
  discountTotal?: number;
  items?: SaleItem[];
  total: number;
  paymentType: PaymentType;
  paymentMethod: PaymentMethod;
  downPayment: number;
  creditAmount: number;
  customerId: string;
  customerName: string;
  saleDate: string; // YYYY-MM-DD
  createdAtMs: number;
}

export interface Payment {
  id: string;
  ownerId: string;
  customerId: string;
  customerName: string;
  amount: number;
  method: PaymentMethod;
  note: string;
  paymentDate: string; // YYYY-MM-DD
  balanceAfter: number;
  createdAtMs: number;
}

export interface CategorySummary {
  category: ProductCategory;
  label: string;
  totalSales: number;
  units: number;
  count: number;
  sharePercent: number;
}

export interface SalesTrendPoint {
  date: string;
  label: string;
  contado: number;
  credito: number;
  total: number;
}

export interface DashboardMetrics {
  totalSales: number;
  salesCount: number;
  cashCollected: number;
  creditIssued: number;
  paymentsCollected: number;
  totalInflow: number;
  totalOutstandingBalance: number;
  debtorCount: number;
  averageTicket: number;
  creditSharePercent: number;
  recoveryRatePercent: number;
}

export interface ActivityItem {
  id: string;
  kind: 'sale' | 'payment';
  date: string;
  createdAtMs: number;
  title: string;
  subtitle: string;
  customerName: string;
  amount: number;
  paymentType?: PaymentType;
  category?: ProductCategory;
  method: PaymentMethod;
}

export interface CustomerStatementEntry {
  id: string;
  kind: 'sale' | 'payment';
  date: string;
  createdAtMs: number;
  concept: string;
  category?: ProductCategory;
  method: PaymentMethod;
  paymentType?: PaymentType;
  totalAmount: number;
  balanceDelta: number;
  note?: string;
}
