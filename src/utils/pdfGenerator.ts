import { jsPDF } from 'jspdf';
import type { Customer, Payment, Sale } from '../types/store';
import {
  CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_TYPE_LABELS,
  formatCurrency,
  formatFullDate,
  getCustomerCreditStatus,
  getTodayDateString,
  roundMoney,
} from './ledger';

const COLOR_INK: [number, number, number] = [15, 23, 42]; // slate-900
const COLOR_MUTED: [number, number, number] = [100, 116, 139]; // slate-500
const COLOR_BORDER: [number, number, number] = [226, 232, 240]; // slate-200
const COLOR_SURFACE: [number, number, number] = [248, 250, 252]; // slate-50
const COLOR_EMERALD: [number, number, number] = [4, 120, 87]; // emerald-700
const COLOR_AMBER: [number, number, number] = [146, 64, 14]; // amber-800
const COLOR_RED: [number, number, number] = [185, 28, 28]; // red-700

export function slugifyFilenamePart(value: string): string {
  const normalized = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return normalized || 'cliente';
}

export function formatTicketFolio(saleId: string): string {
  const clean = saleId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = clean.slice(-6) || '000001';
  return `#${suffix}`;
}

export function buildStatementPdfFilename(
  customerName: string,
  referenceDate: Date = new Date(),
): string {
  const slug = slugifyFilenamePart(customerName);
  const dateStr = getTodayDateString(referenceDate);
  return `estado-cuenta-${slug}-${dateStr}.pdf`;
}

export function buildSaleTicketPdfFilename(
  sale: Pick<Sale, 'customerName' | 'saleDate' | 'id'>,
): string {
  const slug = slugifyFilenamePart(sale.customerName);
  const dateStr = sale.saleDate || getTodayDateString();
  return `ticket-venta-${slug}-${dateStr}.pdf`;
}

function getStatusColor(status: 'al-corriente' | 'con-saldo' | 'limite-excedido'): [number, number, number] {
  if (status === 'al-corriente') return COLOR_EMERALD;
  if (status === 'limite-excedido') return COLOR_RED;
  return COLOR_AMBER;
}

/**
 * Builds a Letter-sized customer account statement PDF with summary metrics,
 * payment progress bar, purchases ledger, and installment payments history.
 */
export function buildCustomerStatementPdf(
  customer: Customer,
  sales: Sale[],
  payments: Payment[],
  referenceDate: Date = new Date(),
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 215.9mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 279.4mm
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 20;

  const health = getCustomerCreditStatus(customer);
  const todayLabel = formatFullDate(getTodayDateString(referenceDate));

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

  const totalPayments = roundMoney(customerPayments.reduce((acc, p) => acc + p.amount, 0));

  // Top dark accent stripe
  doc.setFillColor(...COLOR_INK);
  doc.rect(0, 0, pageWidth, 3.5, 'F');

  let y = 16;

  // Brand Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...COLOR_INK);
  doc.text('Original Kicks', marginX, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLOR_MUTED);
  doc.text('Estado de cuenta del cliente', marginX, y + 5.5);

  // Right-aligned emission metadata
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_MUTED);
  doc.text(`Fecha de emisión: ${todayLabel}`, pageWidth - marginX, y - 0.5, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...getStatusColor(health.status));
  doc.text(health.label, pageWidth - marginX, y + 5, { align: 'right' });

  y += 12;

  // Customer Info Box + Paid Progress Bar
  const notesText = customer.notes.trim();
  const wrappedNotes = notesText ? doc.splitTextToSize(`Notas: ${notesText}`, contentWidth - 10) : [];
  const infoBoxHeight = 25 + (wrappedNotes.length > 0 ? wrappedNotes.length * 4 + 2 : 0);

  doc.setFillColor(...COLOR_SURFACE);
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, y, contentWidth, infoBoxHeight, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLOR_INK);
  doc.text(customer.name, marginX + 5, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_MUTED);
  doc.text(`Teléfono: ${customer.phone || 'Sin teléfono'}`, marginX + 5, y + 12.2);

  // Progress bar on right side of customer box
  const barWidth = 62;
  const barX = pageWidth - marginX - 5 - barWidth;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_MUTED);
  doc.text('Progreso de pago', barX, y + 6.8);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLOR_INK);
  doc.text(`${health.paidPercent}% pagado`, barX + barWidth, y + 6.8, { align: 'right' });

  doc.setFillColor(226, 232, 240);
  doc.roundedRect(barX, y + 9.2, barWidth, 2.6, 1.3, 1.3, 'F');
  if (health.paidPercent > 0) {
    doc.setFillColor(...getStatusColor(health.status));
    doc.roundedRect(
      barX,
      y + 9.2,
      Math.max(2.6, (barWidth * health.paidPercent) / 100),
      2.6,
      1.3,
      1.3,
      'F',
    );
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_MUTED);
  doc.text(
    `Límite de crédito: ${formatCurrency(customer.creditLimit)}  ·  Disponible: ${formatCurrency(health.availableCredit)}`,
    marginX + 5,
    y + 18.2,
  );

  if (wrappedNotes.length > 0) {
    doc.setFontSize(8);
    doc.setTextColor(...COLOR_MUTED);
    doc.text(wrappedNotes, marginX + 5, y + 23.2);
  }

  y += infoBoxHeight + 6;

  // 4-Column KPI Strip
  const kpiHeight = 20;
  const colW = contentWidth / 4;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...COLOR_BORDER);
  doc.roundedRect(marginX, y, contentWidth, kpiHeight, 2, 2, 'FD');

  const kpis: {
    label: string;
    value: string;
    color: [number, number, number];
  }[] = [
    {
      label: 'Compras totales',
      value: formatCurrency(customer.totalPurchases),
      color: COLOR_INK,
    },
    {
      label: 'Total abonado',
      value: formatCurrency(totalPayments),
      color: COLOR_EMERALD,
    },
    {
      label: 'Saldo pendiente',
      value: formatCurrency(customer.currentBalance),
      color: customer.currentBalance > 0 ? COLOR_AMBER : COLOR_EMERALD,
    },
    {
      label: 'Crédito disponible',
      value: formatCurrency(health.availableCredit),
      color: COLOR_INK,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const cellX = marginX + idx * colW;
    if (idx > 0) {
      doc.setDrawColor(...COLOR_BORDER);
      doc.line(cellX, y + 3, cellX, y + kpiHeight - 3);
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLOR_MUTED);
    doc.text(kpi.label, cellX + 4, y + 7);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...kpi.color);
    doc.text(kpi.value, cellX + 4, y + 14.5);
  });

  y += kpiHeight + 9;

  // Helper to ensure vertical space with clean page breaks
  const ensureSpace = (needed: number, onNewPage?: () => void) => {
    if (y + needed > bottomLimit) {
      doc.addPage();
      doc.setFillColor(...COLOR_INK);
      doc.rect(0, 0, pageWidth, 2.5, 'F');
      y = 16;
      if (onNewPage) onNewPage();
    }
  };

  // --- SECTION 1: PURCHASES TABLE ---
  const drawSalesHeader = () => {
    doc.setFillColor(241, 245, 249);
    doc.rect(marginX, y, contentWidth, 7.5, 'F');
    doc.setDrawColor(...COLOR_BORDER);
    doc.line(marginX, y + 7.5, marginX + contentWidth, y + 7.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLOR_MUTED);
    doc.text('Fecha', marginX + 2.5, y + 5);
    doc.text('Concepto y categoría', marginX + 27, y + 5);
    doc.text('Modalidad', marginX + 99, y + 5);
    doc.text('Pagado', marginX + 143, y + 5, { align: 'right' });
    doc.text('Crédito', marginX + 164, y + 5, { align: 'right' });
    doc.text('Total', marginX + contentWidth - 2.5, y + 5, { align: 'right' });
    y += 7.5;
  };

  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR_INK);
  doc.text(`Compras registradas (${customerSales.length})`, marginX, y);
  y += 3.5;

  drawSalesHeader();

  if (customerSales.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLOR_MUTED);
    doc.text('Este cliente aún no tiene compras registradas.', marginX + 2.5, y + 6.5);
    y += 12;
  } else {
    for (const sale of customerSales) {
      const conceptLines = doc.splitTextToSize(sale.concept, 69);
      const rowHeight = Math.max(10.5, conceptLines.length * 4 + 6.5);
      ensureSpace(rowHeight + 2, drawSalesHeader);

      const textY = y + 4.8;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...COLOR_MUTED);
      doc.text(formatFullDate(sale.saleDate), marginX + 2.5, textY);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.3);
      doc.setTextColor(...COLOR_INK);
      doc.text(conceptLines, marginX + 27, textY);

      const subY = textY + conceptLines.length * 3.8 + 0.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(...COLOR_MUTED);
      doc.text(
        `${CATEGORY_LABELS[sale.category]} · ${sale.quantity} x ${formatCurrency(sale.unitPrice)}`,
        marginX + 27,
        subY,
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(
        ...(sale.paymentType === 'credito' ? COLOR_AMBER : COLOR_EMERALD),
      );
      doc.text(PAYMENT_TYPE_LABELS[sale.paymentType], marginX + 99, textY);
      doc.setFontSize(7.2);
      doc.setTextColor(...COLOR_MUTED);
      doc.text(PAYMENT_METHOD_LABELS[sale.paymentMethod], marginX + 99, textY + 4);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...COLOR_INK);
      doc.text(formatCurrency(sale.downPayment), marginX + 143, textY, { align: 'right' });

      doc.setTextColor(...(sale.creditAmount > 0 ? COLOR_AMBER : COLOR_MUTED));
      doc.text(
        sale.creditAmount > 0 ? formatCurrency(sale.creditAmount) : '—',
        marginX + 164,
        textY,
        { align: 'right' },
      );

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...COLOR_INK);
      doc.text(formatCurrency(sale.total), marginX + contentWidth - 2.5, textY, {
        align: 'right',
      });

      y += rowHeight;
      doc.setDrawColor(...COLOR_BORDER);
      doc.setLineWidth(0.2);
      doc.line(marginX, y, marginX + contentWidth, y);
    }
    y += 8;
  }

  // --- SECTION 2: PAYMENTS TABLE ---
  const drawPaymentsHeader = () => {
    doc.setFillColor(241, 245, 249);
    doc.rect(marginX, y, contentWidth, 7.5, 'F');
    doc.setDrawColor(...COLOR_BORDER);
    doc.line(marginX, y + 7.5, marginX + contentWidth, y + 7.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLOR_MUTED);
    doc.text('Fecha', marginX + 2.5, y + 5);
    doc.text('Método', marginX + 32, y + 5);
    doc.text('Nota / Referencia', marginX + 62, y + 5);
    doc.text('Monto abonado', marginX + 154, y + 5, { align: 'right' });
    doc.text('Saldo tras abono', marginX + contentWidth - 2.5, y + 5, { align: 'right' });
    y += 7.5;
  };

  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR_INK);
  doc.text(`Abonos registrados (${customerPayments.length})`, marginX, y);
  y += 3.5;

  drawPaymentsHeader();

  if (customerPayments.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLOR_MUTED);
    doc.text('Este cliente aún no tiene abonos registrados.', marginX + 2.5, y + 6.5);
    y += 12;
  } else {
    for (const payment of customerPayments) {
      const noteText = payment.note.trim() || 'Sin nota';
      const noteLines = doc.splitTextToSize(noteText, 64);
      const rowHeight = Math.max(8.5, noteLines.length * 4 + 4.5);
      ensureSpace(rowHeight + 2, drawPaymentsHeader);

      const textY = y + 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...COLOR_MUTED);
      doc.text(formatFullDate(payment.paymentDate), marginX + 2.5, textY);

      doc.setTextColor(...COLOR_INK);
      doc.text(PAYMENT_METHOD_LABELS[payment.method], marginX + 32, textY);

      doc.setTextColor(...(payment.note.trim() ? COLOR_INK : COLOR_MUTED));
      doc.text(noteLines, marginX + 62, textY);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...COLOR_EMERALD);
      doc.text(`+${formatCurrency(payment.amount)}`, marginX + 154, textY, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...COLOR_INK);
      doc.text(formatCurrency(payment.balanceAfter), marginX + contentWidth - 2.5, textY, {
        align: 'right',
      });

      y += rowHeight;
      doc.setDrawColor(...COLOR_BORDER);
      doc.setLineWidth(0.2);
      doc.line(marginX, y, marginX + contentWidth, y);
    }
  }

  // Page footers on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...COLOR_BORDER);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 14, pageWidth - marginX, pageHeight - 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLOR_MUTED);
    doc.text('Original Kicks · ¡Gracias por tu preferencia!', marginX, pageHeight - 9.5);
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 9.5, {
      align: 'right',
    });
  }

  return doc;
}

/**
 * Builds an 80mm thermal-receipt style PDF sales ticket for a single sale.
 */
export function buildSaleTicketPdf(
  sale: Sale,
  customer: Customer | null,
  referenceDate: Date = new Date(),
): jsPDF {
  const ticketWidth = 80;
  const marginX = 6;
  const innerWidth = ticketWidth - marginX * 2;

  // Measure wrapped text height first so receipt height matches content tightly
  const measureDoc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [ticketWidth, 180] });
  measureDoc.setFont('helvetica', 'bold');
  measureDoc.setFontSize(9.5);
  const conceptLines = measureDoc.splitTextToSize(sale.concept, innerWidth);
  measureDoc.setFont('helvetica', 'normal');
  measureDoc.setFontSize(8.5);
  const clientLines = measureDoc.splitTextToSize(sale.customerName, innerWidth - 14);

  const hasCustomerPhone = Boolean(customer?.phone?.trim());
  const isCredit = sale.paymentType === 'credito';
  const hasLinkedCustomer = Boolean(customer);
  const hasCreditLimit = Boolean(customer && customer.creditLimit > 0);

  let estimatedHeight = 86;
  estimatedHeight += conceptLines.length * 4.2;
  estimatedHeight += clientLines.length * 4;
  if (hasCustomerPhone) estimatedHeight += 4.5;
  if (isCredit) estimatedHeight += 11;
  if (hasLinkedCustomer) estimatedHeight += 12;
  if (hasCreditLimit) estimatedHeight += 4.5;

  const ticketHeight = Math.max(108, Math.ceil(estimatedHeight));

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [ticketWidth, ticketHeight],
  });

  const drawDashedDivider = (lineY: number) => {
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.25);
    const dashLen = 1.6;
    const gapLen = 1.4;
    for (let x = marginX; x < ticketWidth - marginX; x += dashLen + gapLen) {
      doc.line(x, lineY, Math.min(x + dashLen, ticketWidth - marginX), lineY);
    }
  };

  let y = 10;

  // Brand header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...COLOR_INK);
  doc.text('ORIGINAL KICKS', ticketWidth / 2, y, { align: 'center' });

  y += 4.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_MUTED);
  doc.text('Ticket de venta', ticketWidth / 2, y, { align: 'center' });

  y += 4.5;
  doc.setFontSize(7.8);
  doc.text(
    `Folio ${formatTicketFolio(sale.id)} · ${formatFullDate(sale.saleDate)}`,
    ticketWidth / 2,
    y,
    { align: 'center' },
  );

  y += 4.5;
  drawDashedDivider(y);
  y += 5;

  // Customer Details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_MUTED);
  doc.text('Cliente:', marginX, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_INK);
  doc.text(clientLines, marginX + 14, y);
  y += clientLines.length * 4 + 0.8;

  if (hasCustomerPhone && customer) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLOR_MUTED);
    doc.text(`Tel: ${customer.phone}`, marginX, y);
    y += 4.5;
  }

  y += 1;
  drawDashedDivider(y);
  y += 5;

  // Item Details
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLOR_MUTED);
  doc.text('CONCEPTO', marginX, y);
  doc.text('IMPORTE', ticketWidth - marginX, y, { align: 'right' });

  y += 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...COLOR_INK);
  doc.text(conceptLines, marginX, y);
  y += conceptLines.length * 4 + 1;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_MUTED);
  doc.text(
    `${CATEGORY_LABELS[sale.category]} · ${sale.quantity} x ${formatCurrency(sale.unitPrice)}`,
    marginX,
    y,
  );
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLOR_INK);
  doc.text(formatCurrency(sale.total), ticketWidth - marginX, y, { align: 'right' });

  y += 5;
  drawDashedDivider(y);
  y += 6;

  // Total & Payment Breakdown
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLOR_INK);
  doc.text('TOTAL', marginX, y);
  doc.text(formatCurrency(sale.total), ticketWidth - marginX, y, { align: 'right' });

  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_MUTED);
  doc.text('Modalidad', marginX, y);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...(isCredit ? COLOR_AMBER : COLOR_EMERALD));
  doc.text(PAYMENT_TYPE_LABELS[sale.paymentType], ticketWidth - marginX, y, { align: 'right' });

  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLOR_MUTED);
  doc.text('Método de pago', marginX, y);
  doc.setTextColor(...COLOR_INK);
  doc.text(PAYMENT_METHOD_LABELS[sale.paymentMethod], ticketWidth - marginX, y, { align: 'right' });

  if (isCredit) {
    y += 4.8;
    doc.setTextColor(...COLOR_MUTED);
    doc.text('Pagado hoy (Enganche)', marginX, y);
    doc.setTextColor(...COLOR_INK);
    doc.text(formatCurrency(sale.downPayment), ticketWidth - marginX, y, { align: 'right' });

    y += 4.5;
    doc.setTextColor(...COLOR_MUTED);
    doc.text('Saldo a crédito', marginX, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLOR_AMBER);
    doc.text(formatCurrency(sale.creditAmount), ticketWidth - marginX, y, { align: 'right' });
  }

  if (customer) {
    const health = getCustomerCreditStatus(customer);
    y += 4.5;
    drawDashedDivider(y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLOR_MUTED);
    doc.text('Saldo actual en cuenta', marginX, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...(customer.currentBalance > 0 ? COLOR_AMBER : COLOR_EMERALD));
    doc.text(formatCurrency(customer.currentBalance), ticketWidth - marginX, y, { align: 'right' });

    if (customer.creditLimit > 0) {
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...COLOR_MUTED);
      doc.text('Crédito disponible', marginX, y);
      doc.setTextColor(...COLOR_INK);
      doc.text(formatCurrency(health.availableCredit), ticketWidth - marginX, y, {
        align: 'right',
      });
    }
  }

  y += 5.5;
  drawDashedDivider(y);
  y += 5.5;

  // Footer
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_INK);
  doc.text('¡Gracias por tu compra!', ticketWidth / 2, y, { align: 'center' });

  y += 4.2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...COLOR_MUTED);
  doc.text(
    `Emitido el ${formatFullDate(getTodayDateString(referenceDate))}`,
    ticketWidth / 2,
    y,
    { align: 'center' },
  );

  return doc;
}

export function downloadCustomerStatementPdf(
  customer: Customer,
  sales: Sale[],
  payments: Payment[],
): string {
  const filename = buildStatementPdfFilename(customer.name);
  const doc = buildCustomerStatementPdf(customer, sales, payments);
  doc.save(filename);
  return filename;
}

export function downloadSaleTicketPdf(
  sale: Sale,
  customer: Customer | null,
): string {
  const filename = buildSaleTicketPdfFilename(sale);
  const doc = buildSaleTicketPdf(sale, customer);
  doc.save(filename);
  return filename;
}
