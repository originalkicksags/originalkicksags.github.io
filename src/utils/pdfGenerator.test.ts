import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomerStatementPdf,
  buildSaleTicketPdf,
  buildSaleTicketPdfFilename,
  buildStatementPdfFilename,
  formatTicketFolio,
  slugifyFilenamePart,
} from './pdfGenerator';
import type { Customer, Payment, Sale } from '../types/store';

const sampleCustomer: Customer = {
  id: 'cust_abc123',
  ownerId: 'owner_1',
  name: 'Sofía Ramírez Peña',
  phone: '449 123 4567',
  creditLimit: 5000,
  currentBalance: 1500,
  totalPurchases: 4000,
  notes: 'Cliente frecuente de tenis deportivos',
  createdAtMs: 1000,
  updatedAtMs: 2000,
};

const sampleSales: Sale[] = [
  {
    id: 'sale_001_ab99cd',
    ownerId: 'owner_1',
    concept: 'Nike Air Force 1 Blanco Talla 27',
    category: 'tenis',
    quantity: 1,
    unitPrice: 2800,
    total: 2800,
    paymentType: 'credito',
    paymentMethod: 'efectivo',
    downPayment: 800,
    creditAmount: 2000,
    customerId: 'cust_abc123',
    customerName: 'Sofía Ramírez Peña',
    saleDate: '2026-12-10',
    createdAtMs: 1500,
  },
  {
    id: 'sale_002_ef12gh',
    ownerId: 'owner_1',
    concept: 'Sudadera Oversize Negra',
    category: 'ropa',
    quantity: 2,
    unitPrice: 600,
    total: 1200,
    paymentType: 'contado',
    paymentMethod: 'tarjeta',
    downPayment: 1200,
    creditAmount: 0,
    customerId: 'cust_abc123',
    customerName: 'Sofía Ramírez Peña',
    saleDate: '2026-12-12',
    createdAtMs: 1800,
  },
];

const samplePayments: Payment[] = [
  {
    id: 'pay_001',
    ownerId: 'owner_1',
    customerId: 'cust_abc123',
    customerName: 'Sofía Ramírez Peña',
    amount: 500,
    method: 'transferencia',
    note: 'Abono quincenal',
    paymentDate: '2026-12-14',
    balanceAfter: 1500,
    createdAtMs: 2000,
  },
];

test('slugifyFilenamePart and PDF filename builders produce clean ASCII filenames', () => {
  const refDate = new Date(2026, 11, 15);
  assert.equal(slugifyFilenamePart('Sofía Ramírez Peña'), 'sofia-ramirez-pena');
  assert.equal(slugifyFilenamePart('   '), 'cliente');
  assert.equal(
    buildStatementPdfFilename('Sofía Ramírez Peña', refDate),
    'estado-cuenta-sofia-ramirez-pena-2026-12-15.pdf',
  );
  assert.equal(
    buildSaleTicketPdfFilename(sampleSales[0]),
    'ticket-venta-sofia-ramirez-pena-2026-12-10.pdf',
  );
  assert.equal(formatTicketFolio('sale_001_ab99cd'), '#AB99CD');
});

test('buildCustomerStatementPdf produces a valid PDF document with expected header and pagination', () => {
  const refDate = new Date(2026, 11, 15);
  const doc = buildCustomerStatementPdf(sampleCustomer, sampleSales, samplePayments, refDate);
  const pdfText = doc.output('datauristring');
  assert.ok(pdfText.startsWith('data:application/pdf;'));

  const bytes = new Uint8Array(doc.output('arraybuffer'));
  const magic = String.fromCharCode(...bytes.slice(0, 5));
  assert.equal(magic, '%PDF-');
  assert.ok(bytes.byteLength > 1000);
  assert.equal(doc.getNumberOfPages(), 1);

  // Verify pagination with many rows does not throw and adds pages cleanly
  const manySales: Sale[] = Array.from({ length: 30 }, (_, idx) => ({
    ...sampleSales[0],
    id: `sale_many_${idx}`,
    concept: `Par de tenis edición limitada #${idx + 1}`,
  }));
  const multiPageDoc = buildCustomerStatementPdf(sampleCustomer, manySales, samplePayments, refDate);
  assert.ok(multiPageDoc.getNumberOfPages() >= 2);
});

test('buildSaleTicketPdf produces a valid 80mm receipt PDF for credit and cash sales', () => {
  const refDate = new Date(2026, 11, 15);
  const creditTicket = buildSaleTicketPdf(sampleSales[0], sampleCustomer, refDate);
  const creditBytes = new Uint8Array(creditTicket.output('arraybuffer'));
  assert.equal(String.fromCharCode(...creditBytes.slice(0, 5)), '%PDF-');
  assert.equal(Math.round(creditTicket.internal.pageSize.getWidth()), 80);

  const cashTicket = buildSaleTicketPdf(
    { ...sampleSales[1], customerId: '', customerName: 'Público general' },
    null,
    refDate,
  );
  const cashBytes = new Uint8Array(cashTicket.output('arraybuffer'));
  assert.equal(String.fromCharCode(...cashBytes.slice(0, 5)), '%PDF-');
  assert.ok(cashBytes.byteLength > 800);
});
