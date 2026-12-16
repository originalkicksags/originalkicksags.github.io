# Historial de cambios (Changelog)

Resumen de las principales funcionalidades y mejoras implementadas en **Original Kicks**.

## Implementado

### Ventas multi-artículo y descuentos por producto
- Soporte para agregar de **1 a 20 artículos** dentro de una misma venta en `NewSaleModal`.
- Control independiente por producto para activar o desactivar un **descuento en porcentaje (`%`)**, calculando automáticamente el precio final unitario, ahorro por línea, subtotal sin descuento, descuento total y total final.
- Propagación completa del desglose por artículo y descuentos en `SalesView`, `CustomerStatementDrawer`, desglose por categoría en `DashboardView`, mensajes de estado de cuenta por WhatsApp, tickets 80 mm PDF y estados de cuenta PDF.
- Actualización de `firebase-blueprint.json` y `firestore.rules` manteniendo compatibilidad retroactiva con ventas históricas de un solo concepto.

### Generación de estados de cuenta y tickets en PDF
- Exportación de **Estado de cuenta en PDF** (tamaño Carta) por cliente desde `CustomersView` y `CustomerStatementDrawer`.
- Exportación de **Ticket de venta en PDF** (formato térmico de 80 mm) desde `SalesView` y el historial individual en `CustomerStatementDrawer`.

### Barra de progreso de saldo pagado
- Indicador visual y numérico (`% pagado`) en tarjetas móviles, tabla de clientes, cajón de estado de cuenta y panel de saldos prioritarios en el Dashboard, calculado respecto al porcentaje liquidado sobre las compras totales del cliente.

### Diseño responsivo y pantalla de acceso
- Separación explícita de presentación: formato de **tarjetas** en dispositivos móviles y formato de **tabla / listado** en vista PC across todas las vistas principales.
- Pantalla de inicio de sesión centrada con marca **Original Kicks** y descripción concisa, sin exponer correos en la interfaz pública.
- Limpieza de peticiones iniciales innecesarias (`favicon.ico` válido y eliminación de lecturas sin autenticar al arrancar).

### Estado de cuenta por WhatsApp
- Acción directa en cada cliente para abrir WhatsApp (`https://wa.me/...`) con el mensaje formateado del estado de cuenta: totales, compras con fechas, abonos con fechas y saldo pendiente.

### Seguridad, autenticación y despliegue en GitHub Pages
- Bloqueo estricto de acceso hasta iniciar sesión con Google mediante cuenta autorizada (`originalkicksags@gmail.com`) validada en cliente y en `firestore.rules`.
- Configuración de `vite.config.ts` (`base: './'`) y workflow de GitHub Actions (`.github/workflows/deploy.yml`) para publicar en el dominio raíz `https://originalkicksags.github.io/`.
