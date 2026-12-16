# Guía de contribución y mantenimiento

Lineamientos prácticos para trabajar en el código de **Original Kicks**, ejecutar pruebas y mantener la seguridad e integridad del sistema.

---

## 1. Flujo de trabajo recomendado

1. Instala las dependencias con:
   ```bash
   npm install --legacy-peer-deps
   ```
2. Levanta el entorno de desarrollo:
   ```bash
   npm run dev
   ```
3. Mantén toda lógica financiera, de descuentos, validaciones o formateo desacoplada en `src/utils/` (sin lógica de cálculo compleja dentro de componentes `.tsx`).

---

## 2. Lista de verificación antes de confirmar cambios

Ejecuta estas cuatro comprobaciones después de cualquier modificación:

```bash
# Pruebas unitarias (cálculos, descuentos, reglas de crédito, WhatsApp y PDF)
npx tsx --test src/utils/ledger.test.ts src/utils/pdfGenerator.test.ts

# Verificación estricta de tipos TypeScript
npm run lint

# Validación de reglas de seguridad de Firestore
npx eslint firestore.rules

# Compilación de producción
npm run build
```

---

## 3. Convenciones del proyecto

- **Idioma de la interfaz y copias**: Español (`es-MX`), formato monetario en pesos mexicanos (`MXN`).
- **Compatibilidad de datos**: cualquier cambio en la estructura de `Sale`, `Customer` o `Payment` debe mantener compatibilidad con documentos existentes en Firestore (usando helpers como `getSaleItems` y `getSaleTotals`) y mantenerse sincronizado entre:
  1. `src/types/store.ts`
  2. `firebase-blueprint.json`
  3. `firestore.rules`
  4. `src/services/storeService.ts` y `src/App.tsx`
- **Responsividad**: conservar la vista de tarjetas independientes en móvil (`md:hidden`) y tablas/listas en escritorio (`hidden md:block`), evitando contenedores anidados innecesarios sobre el fondo `#F8F9FA`.
- **Seguridad**: nunca almacenar secretos en el repositorio ni relajar la verificación de propietario en `firestore.rules`. Si modificas `firestore.rules`, valídalo con `npx eslint firestore.rules` y despliégalo en tu proyecto Firebase antes de publicar cambios de frontend que dependan de nuevos campos.

---

## 4. Despliegue

Al hacer `push` a la rama `main` o `master`, GitHub Actions ejecuta `.github/workflows/deploy.yml` y actualiza automáticamente el sitio en GitHub Pages.
