import { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { CheckCircle2, LogOut, Plus, Wallet } from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase/client';
import type {
  AppSection,
  Customer,
  DashboardPeriod,
  Payment,
  Sale,
  SaleItem,
} from './types/store';
import { isAllowedUserEmail } from './utils/ledger';
import {
  createCustomerFs,
  createPaymentFs,
  createSaleFs,
  deleteCustomerFs,
  deletePaymentFs,
  deleteSaleFs,
  seedSampleDataFs,
  updateCustomerFs,
  updatePaymentFs,
  updateSaleFs,
} from './services/storeService';
import {
  downloadCustomerStatementPdf,
  downloadSaleTicketPdf,
} from './utils/pdfGenerator';
import { LoginScreen } from './components/LoginScreen';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { SalesView } from './components/SalesView';
import { CustomersView } from './components/CustomersView';
import { PaymentsView } from './components/PaymentsView';
import {
  NewSaleModal,
  type NewSaleSubmitData,
} from './components/modals/NewSaleModal';
import {
  NewPaymentModal,
  type NewPaymentSubmitData,
} from './components/modals/NewPaymentModal';
import {
  CustomerModal,
  type CustomerSubmitData,
} from './components/modals/CustomerModal';
import { CustomerStatementDrawer } from './components/modals/CustomerStatementDrawer';

const SECTION_TITLES: Record<AppSection, string> = {
  dashboard: 'Dashboard',
  ventas: 'Ventas',
  clientes: 'Clientes y saldos',
  abonos: 'Abonos',
};

function toMs(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts) {
    return (ts as Timestamp).toMillis();
  }
  return Date.now();
}

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [period, setPeriod] = useState<DashboardPeriod>('30d');

  // Strict Google Auth state (only originalkicksags@gmail.com permitted)
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Firestore datasets
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  // Modals & Drawers
  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [paymentCustomerId, setPaymentCustomerId] = useState<string | null>(null);
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [statementCustomerId, setStatementCustomerId] = useState<string | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Close open dialogs/drawers on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (customerModalOpen) {
        setCustomerModalOpen(false);
        setEditingCustomer(null);
      } else if (paymentModalOpen) {
        setPaymentModalOpen(false);
        setEditingPayment(null);
      } else if (saleModalOpen) {
        setSaleModalOpen(false);
        setEditingSale(null);
      } else if (statementCustomerId) {
        setStatementCustomerId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [customerModalOpen, paymentModalOpen, saleModalOpen, statementCustomerId]);

  // Subscribe to Firebase Auth state and strictly enforce allowlist
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      if (!currentUser.emailVerified || !isAllowedUserEmail(currentUser.email)) {
        setUser(null);
        setAuthError(
          'Acceso denegado: esta cuenta de Google no está autorizada para ingresar.',
        );
        setAuthReady(true);
        void signOut(auth);
        return;
      }

      setAuthError(null);
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Live Firestore listeners strictly gated on authReady && authorized uid
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) {
      setCustomers([]);
      setSales([]);
      setPayments([]);
      setCloudLoading(false);
      return;
    }

    setCloudLoading(true);
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 3) setCloudLoading(false);
    };

    const customersQ = query(
      collection(db, 'customers'),
      where('ownerId', '==', uid),
      limit(250),
    );
    const salesQ = query(
      collection(db, 'sales'),
      where('ownerId', '==', uid),
      limit(400),
    );
    const paymentsQ = query(
      collection(db, 'payments'),
      where('ownerId', '==', uid),
      limit(400),
    );

    const unsubCustomers = onSnapshot(
      customersQ,
      (snap) => {
        const rows: Customer[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            name: String(data.name ?? ''),
            phone: String(data.phone ?? ''),
            creditLimit: Number(data.creditLimit ?? 0),
            currentBalance: Number(data.currentBalance ?? 0),
            totalPurchases: Number(data.totalPurchases ?? 0),
            notes: String(data.notes ?? ''),
            createdAtMs: toMs(data.createdAt),
            updatedAtMs: toMs(data.updatedAt),
          };
        });
        setCustomers(rows);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'customers'),
    );

    const unsubSales = onSnapshot(
      salesQ,
      (snap) => {
        const rows: Sale[] = snap.docs.map((d) => {
          const data = d.data();
          const parsedItems: SaleItem[] | undefined = Array.isArray(data.items)
            ? data.items
                .filter((raw): raw is Record<string, unknown> => Boolean(raw) && typeof raw === 'object')
                .map((raw) => ({
                  concept: String(raw.concept ?? ''),
                  category: (raw.category as SaleItem['category']) ?? 'tenis',
                  quantity: Number(raw.quantity ?? 1),
                  unitPrice: Number(raw.unitPrice ?? 0),
                  discountEnabled: Boolean(raw.discountEnabled),
                  discountPercent: Number(raw.discountPercent ?? 0),
                  finalUnitPrice: Number(raw.finalUnitPrice ?? raw.unitPrice ?? 0),
                  subtotal: Number(raw.subtotal ?? 0),
                  discountAmount: Number(raw.discountAmount ?? 0),
                  lineTotal: Number(raw.lineTotal ?? 0),
                }))
            : undefined;

          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            concept: String(data.concept ?? ''),
            category: (data.category as Sale['category']) ?? 'tenis',
            quantity: Number(data.quantity ?? 1),
            unitPrice: Number(data.unitPrice ?? 0),
            ...(typeof data.subtotal === 'number' ? { subtotal: Number(data.subtotal) } : {}),
            ...(typeof data.discountTotal === 'number'
              ? { discountTotal: Number(data.discountTotal) }
              : {}),
            ...(parsedItems && parsedItems.length > 0 ? { items: parsedItems } : {}),
            total: Number(data.total ?? 0),
            paymentType: (data.paymentType as Sale['paymentType']) ?? 'contado',
            paymentMethod: (data.paymentMethod as Sale['paymentMethod']) ?? 'efectivo',
            downPayment: Number(data.downPayment ?? 0),
            creditAmount: Number(data.creditAmount ?? 0),
            customerId: String(data.customerId ?? ''),
            customerName: String(data.customerName ?? 'Público general'),
            saleDate: String(data.saleDate ?? ''),
            createdAtMs: toMs(data.createdAt),
          };
        });
        setSales(rows);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sales'),
    );

    const unsubPayments = onSnapshot(
      paymentsQ,
      (snap) => {
        const rows: Payment[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            customerId: String(data.customerId ?? ''),
            customerName: String(data.customerName ?? ''),
            amount: Number(data.amount ?? 0),
            method: (data.method as Payment['method']) ?? 'efectivo',
            note: String(data.note ?? ''),
            paymentDate: String(data.paymentDate ?? ''),
            balanceAfter: Number(data.balanceAfter ?? 0),
            createdAtMs: toMs(data.createdAt),
          };
        });
        setPayments(rows);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'payments'),
    );

    return () => {
      unsubCustomers();
      unsubSales();
      unsubPayments();
    };
  }, [authReady, uid]);

  const debtorCount = useMemo(
    () => customers.filter((c) => c.currentBalance > 0).length,
    [customers],
  );

  const activeStatementCustomer = useMemo(
    () => customers.find((c) => c.id === statementCustomerId) ?? null,
    [customers, statementCustomerId],
  );

  // --- Auth Handlers ---
  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified || !isAllowedUserEmail(cred.user.email)) {
        await signOut(auth);
        setAuthError(
          'Acceso denegado: esta cuenta de Google no está autorizada para ingresar.',
        );
        return;
      }
      showToast('Sesión iniciada correctamente.');
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Autoriza el dominio "${window.location.hostname}" en Firebase Console → Authentication → Settings → Authorized domains.`,
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Tu navegador bloqueó la ventana emergente de Google. Permite popups e intenta de nuevo.',
        );
      } else if (code === 'auth/popup-closed-by-user') {
        setAuthError('Cerraste la ventana de inicio de sesión antes de completar el acceso.');
      } else {
        setAuthError('No se pudo completar el inicio de sesión con Google. Intenta nuevamente.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setStatementCustomerId(null);
      setSaleModalOpen(false);
      setEditingSale(null);
      setPaymentModalOpen(false);
      setEditingPayment(null);
      setCustomerModalOpen(false);
      setEditingCustomer(null);
    } catch {
      showToast('No se pudo cerrar sesión.');
    }
  };

  // --- Store Actions (Firestore only) ---
  const handleSaveCustomer = async (data: CustomerSubmitData, existingId?: string) => {
    if (!user) return;
    if (existingId) {
      const existingCustomer = customers.find((c) => c.id === existingId);
      if (!existingCustomer) return;
      await updateCustomerFs(existingCustomer, data, sales, payments);
      showToast('Cliente y registros asociados actualizados.');
    } else {
      await createCustomerFs(user.uid, data);
      showToast('Cliente agregado correctamente.');
    }
  };

  const handleDeleteCustomer = async (customer: Customer) => {
    if (!user || customer.currentBalance > 0) return;
    await deleteCustomerFs(customer.id);
    if (statementCustomerId === customer.id) setStatementCustomerId(null);
    showToast('Cliente eliminado.');
  };

  const handleSaveSale = async (data: NewSaleSubmitData, existingSaleId?: string) => {
    if (!user) return;
    const newCustomer = data.customerId
      ? (customers.find((c) => c.id === data.customerId) ?? null)
      : null;

    if (existingSaleId) {
      const oldSale = sales.find((s) => s.id === existingSaleId);
      if (!oldSale) return;
      const oldCustomer = oldSale.customerId
        ? (customers.find((c) => c.id === oldSale.customerId) ?? null)
        : null;
      await updateSaleFs(oldSale, data, oldCustomer, newCustomer, sales, payments);
      showToast('Venta actualizada y saldos recalculados.');
      return;
    }

    await createSaleFs(user.uid, data, newCustomer, sales, payments);
    showToast(
      data.paymentType === 'credito'
        ? 'Venta a crédito registrada y saldo actualizado.'
        : 'Venta de contado registrada.',
    );
  };

  const handleDeleteSale = async (sale: Sale) => {
    if (!user) return;
    const linkedCustomer = sale.customerId
      ? (customers.find((c) => c.id === sale.customerId) ?? null)
      : null;

    await deleteSaleFs(sale, linkedCustomer, sales, payments);
    showToast('Venta eliminada y saldo recalculado.');
  };

  const handleSavePayment = async (
    data: NewPaymentSubmitData,
    customer: Customer,
    existingPaymentId?: string,
  ) => {
    if (!user) return;
    if (existingPaymentId) {
      const oldPayment = payments.find((p) => p.id === existingPaymentId);
      if (!oldPayment) return;
      const oldCustomer = oldPayment.customerId
        ? (customers.find((c) => c.id === oldPayment.customerId) ?? null)
        : null;
      await updatePaymentFs(oldPayment, data, oldCustomer, customer, sales, payments);
      showToast('Abono actualizado y saldos recalculados.');
      return;
    }

    await createPaymentFs(user.uid, data, customer, sales, payments);
    showToast('Abono registrado y saldo actualizado.');
  };

  const handleDeletePayment = async (payment: Payment) => {
    if (!user) return;
    const customer = customers.find((c) => c.id === payment.customerId) ?? null;
    await deletePaymentFs(payment, customer, sales, payments);
    showToast('Abono revertido y saldo restaurado.');
  };

  const handleSeedCloudData = async () => {
    if (!user || isSeeding) return;
    setIsSeeding(true);
    try {
      await seedSampleDataFs(user.uid);
      showToast('Datos de ejemplo cargados en tu cuenta.');
    } finally {
      setIsSeeding(false);
    }
  };

  const openNewSaleModal = () => {
    setEditingSale(null);
    setSaleModalOpen(true);
  };

  const openEditSaleModal = (sale: Sale) => {
    setEditingSale(sale);
    setSaleModalOpen(true);
  };

  const openPaymentModal = (customerId: string | null = null) => {
    setEditingPayment(null);
    setPaymentCustomerId(customerId);
    setPaymentModalOpen(true);
  };

  const openEditPaymentModal = (payment: Payment) => {
    setEditingPayment(payment);
    setPaymentCustomerId(payment.customerId);
    setPaymentModalOpen(true);
  };

  const handleDownloadStatementPdf = (customer: Customer) => {
    downloadCustomerStatementPdf(customer, sales, payments);
    showToast('Estado de cuenta PDF descargado.');
  };

  const handleDownloadSaleTicketPdf = (sale: Sale) => {
    const linkedCustomer = sale.customerId
      ? (customers.find((c) => c.id === sale.customerId) ?? null)
      : null;
    downloadSaleTicketPdf(sale, linkedCustomer);
    showToast('Ticket de venta PDF descargado.');
  };

  // Gate 1: Auth checking state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <p className="font-display text-lg font-bold text-slate-900">Original Kicks</p>
          <p className="text-xs text-slate-500">Verificando sesión...</p>
        </div>
      </div>
    );
  }

  // Gate 2: Require authorized Google user before revealing the app
  if (!user) {
    return (
      <LoginScreen
        loading={authLoading}
        error={authError}
        onSignIn={handleSignIn}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900 flex">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        debtorCount={debtorCount}
        user={user}
        onSignOut={handleSignOut}
      />

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 pb-16 lg:pb-0">
        {/* Top Workspace Header */}
        <header className="h-16 bg-white border-b border-slate-200 sticky top-0 z-10 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="lg:hidden font-display text-sm font-bold text-slate-900 whitespace-nowrap shrink-0">
              Original Kicks
            </span>
            <span className="lg:hidden text-slate-300" aria-hidden="true">/</span>
            <span className="hidden lg:inline text-sm text-slate-500 whitespace-nowrap">
              Tienda
            </span>
            <span className="hidden lg:inline text-slate-300" aria-hidden="true">/</span>
            <h1 className="font-display text-base font-semibold text-slate-900 truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="lg:hidden p-2 text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={debtorCount === 0}
              onClick={() => openPaymentModal(null)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
              Registrar abono
            </button>
            <button
              type="button"
              onClick={openNewSaleModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Nueva venta
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {cloudLoading ? (
            <div className="space-y-6" aria-busy="true" aria-label="Cargando datos">
              <div className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
                <div className="xl:col-span-5 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
              </div>
            </div>
          ) : (
            <>
              {activeSection === 'dashboard' && (
                <DashboardView
                  sales={sales}
                  payments={payments}
                  customers={customers}
                  period={period}
                  onPeriodChange={setPeriod}
                  onNavigate={setActiveSection}
                  onOpenNewSale={openNewSaleModal}
                  onOpenPaymentForCustomer={(id) => openPaymentModal(id)}
                  onOpenCustomerStatement={(id) => setStatementCustomerId(id)}
                  onLoadSampleData={handleSeedCloudData}
                  isSeeding={isSeeding}
                />
              )}

              {activeSection === 'ventas' && (
                <SalesView
                  sales={sales}
                  onOpenNewSale={openNewSaleModal}
                  onEditSale={openEditSaleModal}
                  onDeleteSale={handleDeleteSale}
                  onDownloadTicket={handleDownloadSaleTicketPdf}
                />
              )}

              {activeSection === 'clientes' && (
                <CustomersView
                  customers={customers}
                  sales={sales}
                  payments={payments}
                  onOpenNewCustomer={() => {
                    setEditingCustomer(null);
                    setCustomerModalOpen(true);
                  }}
                  onEditCustomer={(c) => {
                    setEditingCustomer(c);
                    setCustomerModalOpen(true);
                  }}
                  onOpenPayment={(id) => openPaymentModal(id)}
                  onOpenStatement={(id) => setStatementCustomerId(id)}
                  onDownloadStatementPdf={handleDownloadStatementPdf}
                />
              )}

              {activeSection === 'abonos' && (
                <PaymentsView
                  payments={payments}
                  customers={customers}
                  onOpenNewPayment={() => openPaymentModal(null)}
                  onEditPayment={openEditPaymentModal}
                  onDeletePayment={handleDeletePayment}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <NewSaleModal
        open={saleModalOpen}
        customers={customers}
        editingSale={editingSale}
        onClose={() => {
          setSaleModalOpen(false);
          setEditingSale(null);
        }}
        onSubmit={handleSaveSale}
        onQuickCreateCustomer={() => {
          setEditingCustomer(null);
          setCustomerModalOpen(true);
        }}
      />

      <NewPaymentModal
        open={paymentModalOpen}
        customers={customers}
        initialCustomerId={paymentCustomerId}
        editingPayment={editingPayment}
        onClose={() => {
          setPaymentModalOpen(false);
          setEditingPayment(null);
        }}
        onSubmit={handleSavePayment}
      />

      <CustomerModal
        open={customerModalOpen}
        editingCustomer={editingCustomer}
        onClose={() => {
          setCustomerModalOpen(false);
          setEditingCustomer(null);
        }}
        onSubmit={handleSaveCustomer}
        onDelete={handleDeleteCustomer}
      />

      <CustomerStatementDrawer
        customer={activeStatementCustomer}
        sales={sales}
        payments={payments}
        onClose={() => setStatementCustomerId(null)}
        onOpenPayment={(id) => {
          openPaymentModal(id);
        }}
        onEditCustomer={(c) => {
          setEditingCustomer(c);
          setCustomerModalOpen(true);
        }}
        onEditSale={openEditSaleModal}
        onEditPayment={openEditPaymentModal}
        onDownloadStatementPdf={handleDownloadStatementPdf}
        onDownloadSaleTicketPdf={handleDownloadSaleTicketPdf}
      />

      {/* Transient Confirmation Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 lg:bottom-6 right-4 sm:right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg text-xs font-medium flex items-center gap-2 shadow-lg"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
