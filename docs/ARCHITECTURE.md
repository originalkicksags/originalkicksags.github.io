# Arquitectura Técnica — Original Kicks

Este documento describe el diseño interno de **Original Kicks**, sus flujos de datos, invariantes contables y criterios de interfaz.

---

## 1. Flujo de autenticación y arranque

1. Al cargar la aplicación (`src/App.tsx`), `onAuthStateChanged` verifica la sesión actual de Firebase Auth sin realizar lecturas previas sin autenticar a Firestore.
2. Si no existe sesión o si `emailVerified !== true` o `isAllowedUserEmail(user.email)` es falso (`src/utils/ledger.ts`), la sesión se cierra inmediatamente y se renderiza `LoginScreen`.
3. Solo una vez autenticado con la cuenta autorizada, `App.tsx` suscribe tres listeners en tiempo real (`onSnapshot`) filtrados por `where('ownerId', '==', uid)`:
   - `customers` (límite `250`)
   - `sales` (límite `400`)
   - `payments` (límite `400`)
4. En `src/firebase/client.ts`, Firestore se inicializa con `experimentalAutoDetectLongPolling: true` para garantizar conectividad estable en entornos con proxies o restricciones de WebSocket.

---

## 2. Modelo de datos y compatibilidad retroactiva

El esquema formal reside en [`firebase-blueprint.json`](../firebase-blueprint.json) y las interfaces en [`src/types/store.ts`](../src/types/store.ts).

### `Customer`
- Almacena `name`, `phone`, `creditLimit`, `currentBalance`, `totalPurchases`, `notes` y marcas de tiempo de servidor (`createdAt`, `updatedAt`).
- Un cliente solo puede eliminarse cuando `currentBalance == 0`.

### `Sale` y `SaleItem`
- Cada venta conserva campos de nivel superior (`concept`, `category`, `quantity`, `unitPrice`, `total`, `paymentType`, `paymentMethod`, `downPayment`, `creditAmount`, `customerId`, `customerName`, `saleDate`).
- Las ventas multi-artículo o con descuento almacenan adicionalmente:
  - `subtotal`: suma de precios de lista antes de descuentos.
  - `discountTotal`: ahorro total acumulado en la venta.
  - `items`: arreglo de `1` a `20` objetos `SaleItem` (`concept`, `category`, `quantity`, `unitPrice`, `discountEnabled`, `discountPercent`, `finalUnitPrice`, `subtotal`, `discountAmount`, `lineTotal`).
- **Compatibilidad con ventas históricas**: las utilidades `getSaleItems(sale)` y `getSaleTotals(sale)` en `src/utils/ledger.ts` normalizan automáticamente documentos antiguos (sin arreglo `items`) convirtiéndolos en una línea única equivalente para `SalesView`, `DashboardView`, `CustomerStatementDrawer`, WhatsApp y PDF.

### `Payment`
- Registra cada abono aplicado a un cliente (`amount`, `method`, `note`, `paymentDate`, `balanceAfter`).
- Tanto `Sale` como `Payment` son registros inmutables en Firestore (`allow update: if false` en `firestore.rules`).

---

## 3. Reglas de negocio y cálculos (`src/utils/ledger.ts`)

Toda la aritmética monetaria utiliza `roundMoney()` (redondeo a 2 decimales con `Number.EPSILON`).

### Descuentos por artículo
Para cada `SaleItemDraft`:
- `discountPercent` efectivo es `0` si `discountEnabled === false`, o un valor acotado en `(0, 100]` si está activo.
- `subtotal = roundMoney(quantity * unitPrice)`
- `finalUnitPrice = discountEnabled ? roundMoney(unitPrice * (1 - discountPercent / 100)) : unitPrice`
- `lineTotal = roundMoney(quantity * finalUnitPrice)`
- `discountAmount = roundMoney(Math.max(0, subtotal - lineTotal))`

Calcular `lineTotal` desde `finalUnitPrice` garantiza consistencia exacta en tickets (`cantidad × precio final unitario == importe`) y evita diferencias de centavos al sumar artículos.

### Crédito directo y porcentaje pagado
- En ventas de **contado**: `downPayment = total`, `creditAmount = 0`.
- En ventas a **crédito directo**: requiere cliente seleccionado, `0 <= downPayment < total` y `creditAmount = roundMoney(total - downPayment) > 0`.
- **Progreso de pago del cliente** (`getCustomerCreditStatus`):
  - `paidAmount = roundMoney(max(0, totalPurchases - currentBalance))`
  - `paidPercent = totalPurchases > 0 ? (currentBalance <= 0 ? 100 : clamp(0, 100, round((paidAmount / totalPurchases) * 100))) : 0`
- **Desglose por categoría** (`buildCategoryBreakdown`): recorre `getSaleItems(sale)` para asignar ingresos y piezas exactas a `tenis`, `ropa` y `accesorios`, incluso cuando una sola venta mezcla artículos de distintas categorías.

### Escrituras atómicas (`src/services/storeService.ts`)
- `createSaleFs` y `deleteSaleFs` actualizan el documento de la venta y el del cliente (`currentBalance`, `totalPurchases`) dentro de un mismo `writeBatch`.
- `createPaymentFs` y `deletePaymentFs` actualizan el documento del abono y el `currentBalance` del cliente dentro de un mismo `writeBatch`.

---

## 4. Generación de documentos PDF (`src/utils/pdfGenerator.ts`)

Los documentos se construyen completamente en el navegador con `jsPDF` y se descargan directamente con `doc.save(...)` (sin abrir pestañas emergentes):

- **Estado de cuenta (`buildCustomerStatementPdf`)**:
  - Formato **Carta** (`215.9 × 279.4 mm`) con paginación automática y pie de página en cada hoja.
  - Incluye cabecera de estado crediticio, barra visual de progreso de pago (`paidPercent`), tira de 4 KPIs, tabla de compras (con sublíneas por artículo y descuento aplicado) y tabla de abonos.
- **Ticket de venta (`buildSaleTicketPdf`)**:
  - Ancho térmico estándar de **80 mm** con medición previa de líneas envueltas para ajustar dinámicamente el alto del documento al número de artículos, descuentos y datos del cliente.

---

## 5. Estrategia de interfaz responsiva

- **Vista móvil y tablet (`< 1280px` / `xl:hidden`)**: todos los registros (saldos prioritarios y movimientos en `DashboardView`, historial en `SalesView`, directorio en `CustomersView`, abonos en `PaymentsView` y movimientos en `CustomerStatementDrawer`) se muestran como **tarjetas independientes de altura dinámica** (`items-start`) adaptadas al ancho de pantalla (`grid-cols-1` en móvil y `md:grid-cols-2` en tablet) sobre el fondo `#F8F9FA`, acompañadas de barra inferior fija en `< lg`.
- **Vista PC / escritorio (`>= 1280px` / `hidden xl:block`)**: los registros se presentan en tablas densas o listas divididas de una sola elevación (`border-slate-200`) acompañadas de barra lateral fija.

