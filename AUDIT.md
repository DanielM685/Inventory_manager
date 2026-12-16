# AUDIT.md — Auditoría técnica (2026-12-15)

## 1. Puntos de entrada y flujo

- **Main:** `electron/main.js` → `registerIpcHandlers()` → `getDatabase()` (migraciones) → backup automático (sin `await`) → ventana.
- **Preload:** `electron/preload.js` expone `window.api` (contextIsolation + sandbox).
- **Renderer:** `src/index.html` → `src/main.jsx` → `src/App.jsx` → `src/navigation/AppNavigator.jsx` (navegación por `useState`, rutas en `routes.js`).
- **Flujo:** `pages/` → `hooks/` → `services/` → `window.api` → `electron/ipc/*` → `backend/modules/*Service` → `*Repository` → SQLite.
- El dashboard es la excepción: `dashboardService.js` es de solo lectura sobre los repositories.
- Respuesta IPC: `{ success, data | message }` (`electron/ipc/ipcResult.js`); `system:ping` devuelve el objeto sin envolver.

## 2. Funcionalidades

**Completas (UI → SQLite, verificado por lectura de código; la app no se ejecutó):**
- Productos: listar, buscar, crear, editar, eliminar (bloqueado si tiene movimientos).
- Movimientos: entradas, salidas (valida stock) e historial.
- Ventas: multilínea, historial con detalle, anulación y reportes por fecha/métrica.
- Dashboard: conteos, stock bajo, últimos movimientos, ingreso de hoy y ganancia total.
- Backup manual y automático (máx. uno cada 24 h).

**Incompletas o ausentes:**
- Restaurar backups: no existe en la app (aviso en `src/pages/Backup.jsx:116`).
- Exportar reportes: fuera de alcance (`VENTAS_SPEC.md` §1).
- Tabla `users` creada sin uso (`backend/database/database.js:67`), prevista para el futuro.
- `MANUAL_USUARIO.md` no documenta Ventas, precios ni costos.

**Botones muertos y TODOs:** no se encontraron botones sin acción ni marcas TODO/FIXME/HACK.
**API sin consumidor en la UI:** `system.ping`, `products.getById`, `movements.getByProduct`.

## 3. Errores y deuda (por prioridad)

### Alta
1. ~~Fecha en UTC en vez de local~~ **Corregido** (`src/utils/date.js`, `salesService.js`). Las ventas ya guardadas después de las 19:00 pueden conservar la fecha del día siguiente.
2. **Migraciones sin transacción** (`backend/database/database.js:121-124`): un fallo a medias deja el esquema parcial y `user_version` sin actualizar; el reintento choca con columnas/tablas ya creadas.
3. **Fallo de BD silenciado:** `electron/main.js:55-60` solo lo registra en consola y abre la ventana. `dbInstance` se asigna antes de migrar (`database.js:137-141`), así que las llamadas siguientes usan la BD sin migrar.
4. **Sin pruebas** ni script `test`: stock, ventas, anulaciones y migraciones no tienen red de seguridad.

### Media
5. Error de reportes nunca mostrado: `useSalesReports` devuelve `error`, `src/pages/Sales.jsx` no lo usa.
6. Errores al cargar productos no se muestran en `src/pages/Movements.jsx:8` ni `Sales.jsx:10`; se ve "No hay productos".
7. Búsqueda sin control de orden (`src/hooks/useProducts.js:12-43`): una respuesta antigua puede pisar la nueva.
8. "Movimientos recientes" cuenta como máximo 10 (`backend/modules/inventory/dashboardService.js:14`).
9. Backups sin rotación ni restauración (`backend/backup/backupService.js`); quedan en el mismo disco que la BD.
10. El backend acepta decimales en cantidades y montos (`inventoryService.js:16-48`, `salesService.js:21-35`); el diseño exige enteros.
11. `electron-builder.yml:5-15` no excluye `AGENTS.md`, `CLAUDE.md` ni `AUDIT.md`: entrarían en el instalador.

### Baja
12. `shell.openExternal` sin validar protocolo (`electron/main.js:26-29`); no hay bloqueo de instancia única.
13. Historiales sin paginación (`movementRepository.findAll`, `salesRepository.findAll`).
14. `README.md` desactualizado: omite el dominio `sales` y dice que solo existe `inventory`.
15. Icono genérico de Electron (según `README.md` §11).

## 4. Compilación y linter

**Build** (`electron-vite build`, salida a carpeta temporal): ✅ correcto.
- Aviso: falta `"type": "module"` en `package.json` ("Reparsing as ES module").
- Bundle del renderer: 744 kB. No se probó el empaquetado (`build:win`).

**Lint** (`eslint .`): ❌ 74 errores, 1745 advertencias.

| Regla (errores) | N.º | Archivo:líneas |
|---|---|---|
| `react/prop-types` | 64 | `src/components/`: `Alert.jsx:51`, `LowStockTable.jsx:1-21`, `MovementHistoryTable.jsx:5-26`, `ProductForm.jsx:17-30`, `ProductTable.jsx:35-77`, `SaleForm.jsx:19-102`, `SalesHistoryTable.jsx:7-75`, `SalesReports.jsx:34-154`; `src/navigation/NavBar.jsx:1-7`; `src/pages/Dashboard.jsx:83` |
| `react-hooks/set-state-in-effect` | 6 | `src/components/ProductForm.jsx:22`; `src/hooks/`: `useDashboard.js:61`, `useMovements.js:26`, `useProducts.js:32`, `useSales.js:26`, `useSalesReports.js:42` |
| `react/no-unescaped-entities` | 4 | `src/pages/Dashboard.jsx:134`, `src/pages/Sales.jsx:65` |

**Advertencias:** 1730 son finales de línea CRLF en la copia local (`core.autocrlf=true`; en el índice son LF y `.editorconfig` pide LF). Un `.gitattributes` con `* text=auto eol=lf` lo evitaría. Las 15 restantes son de formato:
- `backend/modules/`: `inventory/inventoryService.js:70,158,184`, `inventory/movementRepository.js:15`, `inventory/productRepository.js:50`, `sales/salesRepository.js:34`
- `electron/ipc/`: `backupHandlers.js:6`, `inventory/productHandlers.js:6`, `sales/salesHandlers.js:6-9`
- `src/`: `components/SaleForm.jsx:136`, `hooks/useProducts.js:92`, `hooks/useSales.js:39`
