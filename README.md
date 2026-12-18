# Original Kicks

Sistema web de control de ventas, clientes, crédito directo y abonos diseñado para la operación diaria de tienda de **tenis, ropa y accesorios**.

Sitio publicado: [`https://originalkicksags.github.io/`](https://originalkicksags.github.io/)

---

## Funcionalidades principales

- **Acceso restringido con Google Auth**: la aplicación bloquea el acceso hasta iniciar sesión con la cuenta de Google verificada y autorizada tanto en cliente (`isAllowedUserEmail` en `src/utils/ledger.ts`) como en las reglas de seguridad de Firestore (`firestore.rules`).
- **Dashboard operativo (`DashboardView`)**:
  - Indicadores principales por periodo (`7 días`, `30 días`, `Todo`): ventas totales, ingreso cobrado, saldo por cobrar y ticket promedio.
  - Gráfica apilada de tendencia diaria (**Contado / Enganche vs Crédito directo**) con Recharts.
  - Desglose de ventas por categoría (**Tenis**, **Ropa**, **Accesorios**) con participación porcentual y unidades vendidas.
  - Saldos pendientes prioritarios y movimientos recientes.
- **Ventas multi-artículo y descuentos por producto (`NewSaleModal` y `SalesView`)**:
  - Soporte para **1 a 20 artículos por venta**, cada uno con concepto, categoría, cantidad y precio unitario.
  - Activación independiente de **descuento en porcentaje (`%`) por artículo**, calculando en tiempo real el precio unitario final, descuento aplicado, subtotal y total de la venta.
  - Modalidades de **Contado** o **Crédito directo** (con enganche opcional y actualización atómica del saldo del cliente), además de método de pago (`Efectivo`, `Tarjeta`, `Transferencia`).
  - Búsqueda por cliente o producto (incluyendo artículos individuales) y filtros por categoría y modalidad.
- **Clientes y saldos (`CustomersView` y `CustomerStatementDrawer`)**:
  - Registro, edición y control de límite de crédito, compras acumuladas y saldo pendiente.
  - **Barra de progreso de pago** calculada según el porcentaje ya pagado respecto a las compras totales del cliente.
  - **Envío de estado de cuenta por WhatsApp** (`https://wa.me/...`) con el resumen de compras, artículos, descuentos, abonos y saldo actualizado con fechas.
  - Cajón lateral con el historial cronológico completo de movimientos del cliente.
- **Control de abonos (`PaymentsView` y `NewPaymentModal`)**:
  - Registro y reversión atómica de abonos parciales o liquidaciones contra el saldo del cliente.
  - Filtros por método de pago y buscador por cliente o referencia.
- **Generación de PDF en el navegador (`src/utils/pdfGenerator.ts`)**:
  - **Estado de cuenta en PDF** (formato Carta): resumen financiero, barra de progreso de pago, tabla de compras con detalle por artículo/descuento y tabla de abonos.
  - **Ticket de venta en PDF** (formato térmico de 80 mm con altura dinámica): folio, fecha, cliente, artículos individuales, descuentos por producto, subtotal, total y desglose de crédito.
- **Diseño responsivo**: tarjetas independientes de altura dinámica en vista móvil y tablet (`< xl`) y tablas o listas estructuradas en vista de escritorio (`xl+`).

---

## Stack tecnológico

| Capa | Tecnología |
| --- | --- |
| Interfaz | React 19, TypeScript, Tailwind CSS v4 |
| Empaquetado | Vite 8 (`base: './'` para despliegue estático) |
| Autenticación y base de datos | Firebase Authentication (Google) y Cloud Firestore |
| Gráficas e iconografía | Recharts, Lucide React |
| Documentos PDF | jsPDF (generación 100% del lado del cliente) |
| Pruebas y validación | `node:test` + `tsx`, TypeScript (`tsc --noEmit`), ESLint (`@firebase/eslint-plugin-security-rules`) |
| CI / CD | GitHub Actions → GitHub Pages |

---

## Estructura del repositorio

```text
.
├── .github/
│   └── workflows/
│       └── deploy.yml                # Build y despliegue automático a GitHub Pages
├── docs/
│   └── ARCHITECTURE.md               # Arquitectura técnica, modelo de datos y reglas de cálculo
├── public/
│   └── favicon.ico                   # Ícono de la aplicación
├── src/
│   ├── components/
│   │   ├── modals/
│   │   │   ├── CustomerModal.tsx             # Alta y edición de clientes
│   │   │   ├── CustomerStatementDrawer.tsx   # Estado de cuenta lateral del cliente
│   │   │   ├── NewPaymentModal.tsx           # Registro de abonos
│   │   │   └── NewSaleModal.tsx              # Registro de ventas multi-artículo con descuento %
│   │   ├── CustomersView.tsx         # Directorio, barra de progreso, WhatsApp y PDF
│   │   ├── DashboardView.tsx         # KPIs, gráficas y resumen operativo
│   │   ├── ErrorBoundary.tsx         # Manejo de errores de renderizado
│   │   ├── LoginScreen.tsx           # Pantalla de inicio de sesión con Google
│   │   ├── PaymentsView.tsx          # Historial y cobro de abonos
│   │   ├── SalesView.tsx             # Historial de ventas, tickets PDF y cancelaciones
│   │   └── Sidebar.tsx               # Navegación lateral (PC) y barra inferior (móvil)
│   ├── data/
│   │   └── seedData.ts               # Datos de ejemplo opcionales para cuenta nueva
│   ├── firebase/
│   │   └── client.ts                 # Inicialización de Firebase Auth y Firestore
│   ├── services/
│   │   └── storeService.ts           # Operaciones atómicas (writeBatch) contra Firestore
│   ├── types/
│   │   └── store.ts                  # Interfaces TypeScript (Customer, Sale, SaleItem, Payment)
│   ├── utils/
│   │   ├── ledger.ts                 # Cálculos financieros, descuentos, WhatsApp y validaciones
│   │   ├── ledger.test.ts            # Pruebas unitarias de lógica de negocio
│   │   ├── pdfGenerator.ts           # Generación de estados de cuenta y tickets 80mm en PDF
│   │   └── pdfGenerator.test.ts      # Pruebas unitarias de generación PDF
│   ├── App.tsx                       # Estado principal, sesión Firebase y listeners en tiempo real
│   ├── index.css                     # Estilos globales y tema Tailwind v4
│   └── main.tsx                      # Punto de entrada React
├── CHANGELOG.md                      # Historial de cambios y funcionalidades
├── CONTRIBUTING.md                   # Guía de desarrollo, pruebas y despliegue
├── eslint.config.js                  # Configuración de ESLint para reglas de Firestore
├── firebase-applet-config.json       # Configuración del proyecto Firebase cliente
├── firebase-blueprint.json           # Esquema formal de entidades y colecciones Firestore
├── firestore.rules                   # Reglas de seguridad e integridad en Firestore
├── index.html                        # Documento HTML raíz y tipografías
├── metadata.json                     # Metadatos de la aplicación
├── package.json                      # Dependencias y scripts de npm
├── security_spec.md                  # Especificación de seguridad e invariantes de datos
├── tsconfig.json                     # Configuración de TypeScript
└── vite.config.ts                    # Configuración de Vite
```

---

## Seguridad y modelo de datos

La persistencia se apoya en tres colecciones principales definidas en [`firebase-blueprint.json`](./firebase-blueprint.json) y protegidas por [`firestore.rules`](./firestore.rules) (véase también [`security_spec.md`](./security_spec.md)):

- **`/customers/{customerId}`**: datos de contacto, límite de crédito, saldo pendiente (`currentBalance`) y compras acumuladas (`totalPurchases`).
- **`/sales/{saleId}`**: registros inmutables de ventas (`contado` o `credito`), compatibles tanto con ventas simples históricas como con ventas multi-artículo (`items`, `subtotal`, `discountTotal`).
- **`/payments/{paymentId}`**: registros inmutables de abonos vinculados a un cliente con saldo resultante (`balanceAfter`).

Las escrituras que modifican saldos de clientes (`createSaleFs`, `deleteSaleFs`, `createPaymentFs`, `deletePaymentFs`) se ejecutan mediante lotes atómicos (`writeBatch`) validados en el servidor por `firestore.rules`.

---

## Desarrollo local y verificación

### Requisitos previos

- **Node.js 24** (recomendado, alineado con el workflow de despliegue) y `npm`.
- Dominio autorizado en **Firebase Console → Authentication → Settings → Authorized domains** (por ejemplo `localhost` para pruebas locales y `originalkicksags.github.io` en producción).

### Comandos principales

```bash
# 1. Instalar dependencias
npm install --legacy-peer-deps

# 2. Iniciar servidor de desarrollo en http://localhost:3000
npm run dev

# 3. Ejecutar pruebas unitarias (lógica financiera, descuentos y PDF)
npx tsx --test src/utils/ledger.test.ts src/utils/pdfGenerator.test.ts

# 4. Verificar tipos de TypeScript
npm run lint

# 5. Validar reglas de seguridad de Firestore
npx eslint firestore.rules

# 6. Generar compilación de producción en ./dist
npm run build
```

---

## Despliegue en GitHub Pages

El repositorio incluye el flujo automatizado [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml), que se ejecuta en cada `push` a `main` o `master` (o de forma manual con `workflow_dispatch`):

1. Instala dependencias con Node 24 (`npm install --legacy-peer-deps`).
2. Compila el bundle estático con `npm run build` (`base: './'` en `vite.config.ts`).
3. Publica la carpeta `./dist` en **GitHub Pages** (`https://originalkicksags.github.io/`).
