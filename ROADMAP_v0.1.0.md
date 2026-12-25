# ROADMAP_v0.1.0.md — Roadmap de v0.1.0 (archivo cerrado)

> **Archivo de solo lectura.** Copia íntegra del `ROADMAP.md` de v0.1.0, guardada el 2026-12-24. El trabajo de v0.2.0 está en `ROADMAP.md`. Los comentarios del código y `AUDIT.md` que citan «ROADMAP.md» con los contratos C1–C7 o los bloques 0–21 se refieren a este archivo.

Fuentes: `AGENTS.md`, `AUDIT.md` (2026-12-15) y verificación del repositorio en `main` (`44fef84`, 2026-12-21).

> **Estado: CERRADO en la versión v0.1.0** (tag `v0.1.0` sobre `main` en `e8a4d53`, 2026-12-23). Todos los bloques (0–21) y el Cierre están completos. El instalador `inventario-consultorio-0.1.0-setup.exe` está publicado en GitHub Releases. Los cambios posteriores van en un roadmap nuevo.

## Estado real verificado (2026-12-21)

- **Lint** (`npx eslint .`): 10 errores y 33 advertencias (las cifras de `AUDIT.md` §4 son anteriores a la Ola 0). Cada problema está asignado a un bloque; tras la Ola 3, `npx eslint .` debe dar 0 problemas.
  - Errores: `react-hooks/set-state-in-effect` en `ProductForm.jsx`, `useDashboard.js`, `useMovements.js`, `useProducts.js`, `useSales.js` y `useSalesReports.js`; `react/no-unescaped-entities` en `Dashboard.jsx:134` y `Sales.jsx:65`.
  - Advertencias (`prettier/prettier`): en `backend/`, `electron/ipc/` y `src/`, repartidas entre los bloques.
- **Build:** correcto. El aviso `MODULE_TYPELESS_PACKAGE_JSON` viene de `postcss.config.js`, no de main ni de preload.
- **Pruebas:** `database.js` y `backupService.js` importan `app` de `electron`. Ese import falla fuera del proceso Main de Electron (`SyntaxError: ... does not provide an export named 'app'`). Por eso no se puede probar el backend sin el desacople de la Ola 1.
- **Runtime de pruebas:** `ELECTRON_RUN_AS_NODE=1 electron --test` funciona (Node 22.22, ABI 140) y carga `better-sqlite3`. Se usa el Node de Electron para tener el mismo ABI que la app.
- **Datos en desarrollo:** la BD es `process.cwd()/data/consultorio.db` y los backups van a `process.cwd()/backups`. **Cada worktree tiene su propia BD vacía.** En producción: `userData/database/consultorio.db` y `userData/backups`.

## Reglas

1. **Perímetro cerrado:** cada bloque edita solo los archivos que tiene listados. Los archivos nuevos también se listan. Si hace falta otro archivo, el bloque se detiene y primero se actualiza este roadmap en `main`.
2. **Olas:** los bloques de una misma ola corren en paralelo, y ningún archivo aparece en dos bloques de la misma ola. Una ola empieza cuando la anterior está fusionada en `main`.
3. **Contratos:** la sección [Contratos](#contratos) es la interfaz entre bloques. Un bloque no cambia un contrato que no le pertenece. Si lo necesita, se detiene.
4. **Checkboxes:** se marcan solo en `main`, después de fusionar. Ningún worktree edita `ROADMAP.md`.
5. **Formato:** nunca `npm run format`. Usar `npx prettier --write <archivos del perímetro>`.
6. **Lint por bloque:** `npx eslint <archivos del perímetro>` debe dar **0 problemas** (errores y advertencias).
7. **Datos:** cada worktree necesita su propio `npm install`. Desde la Ola 2 (bloque 5b), `npm run seed:dev` llena la BD del worktree con datos de prueba. Nunca copiar una BD real a un worktree.
8. **Comandos:** los ejemplos con `grep` son para Git Bash.
9. **Revisión de contratos:** si un bloque que **define** un contrato no corre en Claude Code (bloques 3 y 11), se revisa antes de fusionar con Claude Code · Sonnet · esfuerzo bajo. La revisión compara el diff con el contrato y no reescribe código.

### Agentes

Cada bloque indica `Entorno · Modelo · esfuerzo` (bajo / medio / alto). En OpenCode no se indica esfuerzo.


| Entorno · Modelo                   | Úsalo para                                                                                  | Bloques                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------- |
| **Claude Code · Opus**             | Solo arquitectura crítica, integridad de datos y auditoría final.                           | 1, 10, 16, 17              |
| **Claude Code · Sonnet**           | Riesgo de pérdida de datos o superficie IPC/preload; revisiones de contrato (regla 9).      | 5, 13, 21                  |
| **Antigravity · Neon** (más capaz) | Lógica de dominio con pruebas, sobre contratos ya escritos en este roadmap.                 | 3, 4, 11, 19, 20           |
| **Antigravity · Helio** (ligero)   | Lógica de hooks acotada y UI con flujos sensibles.                                          | 6, 12                      |
| **OpenCode** (gratuito)            | UI, CSS, componentes, configuración, empaquetado, datos de prueba y documentación mecánica. | 2, 5b, 7, 8, 9, 14, 15, 18 |


### Flujo

```bash
git worktree add ../inv-<nombre> -b <rama> main
cd ../inv-<nombre> && npm install # npm install (solo si no usas node_modules compartido en Orca o si el bloque cambia package.json)
# trabajar, verificar y hacer commit
cd ../Inventory_manager && git merge --no-ff <rama>
npm test && npm run build          # en main, tras cada fusión (desde la Ola 1)
git worktree remove ../inv-<nombre>
```

---

## Contratos

Cada contrato lo define el bloque **dueño**. Los demás lo usan sin modificarlo.

### C1 — Inicialización de datos (dueño: bloque 1)

- `backend/` **no importa `electron`.** Solo `electron/` conoce `app`, `dialog` y las rutas del sistema.
- `backend/database/database.js` exporta:
  - `initDatabase(filePath)`: abre la BD, activa `journal_mode = WAL` y `foreign_keys = ON` y migra. Asigna la instancia solo si la migración termina bien. Si falla, cierra el handle y relanza el error.
  - `getDatabase()`: devuelve la instancia. Lanza un error si la BD no está inicializada.
  - `getDatabasePath()` y `closeDatabase()`.
  - `runMigrations(db, list = migrations)`: cada migración corre en su propia transacción, junto con su `user_version`. Lanza un error si `user_version > CURRENT_SCHEMA_VERSION`.
  - `CURRENT_SCHEMA_VERSION`.
- `backend/backup/backupService.js` exporta `configureBackupsDir(dir)`. Sin configurar, sus funciones lanzan un error.
- `electron/main.js` calcula **exactamente las rutas actuales**:
  - Empaquetado: `userData/database/consultorio.db` y `userData/backups`.
  - Desarrollo: `cwd/data/consultorio.db` y `cwd/backups`.

  Cambiarlas dejaría huérfanos los datos de instalaciones existentes.

### C2 — Validación compartida (dueño: bloque 1)

`backend/shared/validation.js` (nuevo, sin dependencias) exporta:

- `class ValidationError` (`name = 'ValidationError'`, el nombre que revisa `ipcResult.js`).
- `toInteger(value, label)`: acepta enteros y cadenas numéricas enteras (`3`, `'3'`). Rechaza `1.5`, `''`, `null`, booleanos y `NaN` con el error ``${label} debe ser un número entero.``. No valida el rango: eso lo decide cada servicio, con sus mensajes actuales.
- `isIsoDate(value)`: `true` solo para `YYYY-MM-DD` con fecha de calendario válida.

Ambos dominios importan desde aquí. Así se cumple `VENTAS_SPEC.md` §2.2: `sales` no depende del servicio de `inventory`.

### C3 — Resumen del dashboard (dueño: bloque 3)

- `dashboardService.getSummary()` mantiene la forma `{ totalProducts, lowStockCount, recentMovementsCount }`.
- `recentMovementsCount` pasa a significar **movimientos de los últimos 7 días**: `created_at >= STRFTIME('%Y-%m-%dT%H:%M:%fZ','now','-7 days')`, sin tope.
- `getRecentMovements()` sigue devolviendo los 10 últimos.
- Los repositories de `inventory` solo **añaden** funciones: `salesService` usa `productRepository` y `movementRepository`, así que no se cambia ninguna firma existente.

### C4 — Backups (dueño: bloque 5; lo amplía el bloque 10)

- Nombre de archivo: `backup_YYYY-MM-DD_HHMMSS.db`. Si el nombre ya existe, se añade el sufijo `-2`, `-3`… Hoy la resolución es de minutos, y dos copias en el mismo minuto se sobrescriben.
- Patrón reconocido (también para los nombres antiguos): `/^backup_\d{4}-\d{2}-\d{2}_\d{4}(\d{2})?(-\d+)?\.db$/`. Ningún otro archivo de la carpeta se lee ni se borra.
- `listBackups()` → `[{ fileName, sizeBytes, createdAt }]`, del más reciente al más antiguo.
- Retención: después de cada backup correcto se conservan los `BACKUP_RETENTION_COUNT = 30` más recientes.

### C5 — Restauración y exportación por IPC (dueño: bloque 10)

`window.api.backup` queda así:


| Método              | Devuelve (dentro de `{ success, data \| message }`)                           |
| ------------------- | ----------------------------------------------------------------------------- |
| `createManual()`    | `{ fileName, path, createdAt }` (sin cambios)                                 |
| `list()`            | lo mismo que `listBackups()` (C4)                                             |
| `restore(fileName)` | `{ restored: true, safetyBackup }`; la app se reinicia \~500 ms después       |
| `restoreFromFile()` | Main abre el diálogo y devuelve `{ canceled: true }` o lo mismo que `restore` |
| `exportCopy()`      | Main abre el diálogo de guardado y devuelve `{ canceled: true }` o `{ path }` |


- El renderer **nunca envía rutas absolutas**. `fileName` se resuelve dentro de la carpeta de backups, y se rechazan los separadores y `..`.
- Si algo falla, la BD actual sigue abierta y sin cambios.

### C6 — Paginación (dueño: bloque 11; lo consume el bloque 13)

- `inventoryService.getMovementHistoryPage({ limit, offset })` y `salesService.getSalesPage({ limit, offset })` devuelven `{ items, total, limit, offset }`.
- `limit`: entero entre 1 y 200 (por defecto 50). `offset`: entero ≥ 0 (por defecto 0).
- Orden estable:
  - Movimientos: `created_at DESC, id DESC`.
  - Ventas: `sale_date DESC, created_at DESC, id DESC`.
- Los `items` de ventas conservan las columnas actuales (`item_count`, `total`).
- Las funciones `getMovementHistory()` y `getAllSales()` siguen existiendo hasta el bloque 13.

### C7 — Hooks de UI (dueño: Ola 3)

- **Carga inicial sin `set-state-in-effect`:** el estado `loading` empieza en `true`. El efecto llama al servicio y aplica el resultado en `.then`, protegido con `let active = true` y la limpieza `() => { active = false }`. `refresh` sigue disponible para recargas por eventos. Esto también es necesario con `React.StrictMode`.
- **Forma de `useProducts()` (fija):** `{ products, loading, submitting, error, successMessage, searchTerm, search, createProduct, updateProduct, removeProduct, refresh }`. Movimientos y Ventas leen `error` y `loading` de aquí sin modificar el hook.

---

## Ola 0 — Preparación (directo en `main`, sin worktree)

### [x] 0. Base limpia

- **Worktree:** ninguno (`main`).
- **Archivos:** `AGENTS.md`, `AUDIT.md`, `ROADMAP.md`, `backend/modules/sales/salesService.js`, `src/components/SaleForm.jsx`, `src/hooks/useDashboard.js`, `src/utils/`, `.gitattributes` (nuevo), `eslint.config.mjs`.
- **Agente:** Claude Code.
- **Tareas:**
  - [x] Revisar y confirmar (commit) los cambios pendientes. Un worktree nuevo no ve lo que no tiene commit.
  - [x] Añadir `.gitattributes` con `* text=auto eol=lf` y renovar la copia local (elimina 1730 advertencias CRLF).
  - [x] Desactivar `react/prop-types` en `eslint.config.mjs` (elimina 64 errores). Si se prefiere usar PropTypes, hay que repartir esa tarea entre los bloques de la Ola 3 y asignar `package.json`, `Alert.jsx` y `NavBar.jsx`.
- **Verificación:** `git status` limpio; `npm run lint` sin errores `react/prop-types` ni advertencias CRLF; `npm run build`.

---

## Ola 1 — Fundación (en paralelo)

### [x] 1. Desacople de Electron, migraciones, proceso Main y banco de pruebas (#2, #3, #4, #12)

- **Worktree:** `inv-foundation` · rama `chore/foundation`
- **Archivos:**
  - Existentes: `backend/database/database.js`, `backend/backup/backupService.js` (solo `configureBackupsDir`), `electron/main.js`, `package.json`.
  - Nuevos: `backend/shared/validation.js`, `scripts/electron-node.mjs`, `test/helpers/tempDb.mjs`, `test/database.test.mjs`, `test/validation.test.mjs`.
- **Agente:** Claude Code · Opus · alto.
- **Contratos que define:** C1 y C2.
- **Tareas:**
  - [x] **BD (C1):** quitar `import { app } from 'electron'` de `database.js`. Añadir `initDatabase(filePath)`, asignar la instancia solo tras migrar y exportar `runMigrations(db, list)`. Cada migración y su `user_version` van en una sola `db.transaction`. Rechazar una BD con `user_version` mayor que el esquema actual.
  - [x] **Backups (C1):** quitar el import de `electron` de `backupService.js` y añadir `configureBackupsDir(dir)`. No cambiar nada más: la rotación es del bloque 5.
  - [x] **Main:**
    - Calcular las rutas actuales y llamar a `initDatabase` y `configureBackupsDir`.
    - Si la BD falla: `dialog.showErrorBox`, sin backup automático ni ventana, y después `app.quit()`.
    - Llamar a `app.requestSingleInstanceLock()`. Con `second-instance`, restaurar y enfocar la ventana.
    - `setWindowOpenHandler` abre solo URLs `https:` (validadas con `new URL`).
    - Bloquear `will-navigate` hacia orígenes distintos del de la app.
  - [x] **Validación (C2):** crear `backend/shared/validation.js`. Todavía no se usa en los servicios: lo adoptan los bloques 3 y 4.
  - [x] **Banco de pruebas:**
    - `scripts/electron-node.mjs` lanza el binario de Electron (`import electronPath from 'electron'`) con `ELECTRON_RUN_AS_NODE=1` y `--disable-warning=MODULE_TYPELESS_PACKAGE_JSON`, y le pasa los argumentos.
    - Script `"test": "node scripts/electron-node.mjs --test \"test/**/*.test.mjs\""`. Las pruebas nuevas se descubren sin editar `package.json`.
    - `test/helpers/tempDb.mjs` crea una BD con `initDatabase` en `os.tmpdir()` y la borra al terminar. Las pruebas nunca tocan `data/`.
    - `scripts/electron-node.mjs` es genérico: el bloque 5b lo reutiliza para `seed:dev` sin modificarlo.
  - [x] **No** añadir `"type": "module"`: el preload con `sandbox: true` debe seguir siendo CJS y `main` apunta a `out/main/index.js`.
- **Verificación:**
  - `npm test`: pasan las pruebas de BD desde cero hasta la v2, de v1 a v2, de una migración inyectada que falla (`user_version` no avanza y no quedan tablas parciales), de la versión futura rechazada y de `toInteger`/`isIsoDate`.
  - `grep -rn "from 'electron'" backend/` no devuelve nada.
  - `npx eslint backend/database backend/backup backend/shared electron/main.js scripts test` sin problemas; `npm run build`.
  - Prueba manual en el worktree: `npm run start` abre la app con la BD vacía, que se crea y se migra. Un segundo `npm run start` enfoca la ventana existente.
  - Con `printf basura > data/consultorio.db && npm run start`, aparece el diálogo de error, la app se cierra y el archivo no cambia.
- **Al fusionar (en `main`):** en `AGENTS.md`, cambiar la línea «Tests» (hoy marcada como pendiente de la Ola 1) por `npm test`, para que las olas siguientes lo conozcan.

### [x] 2. Configuración de build y empaquetado (#11, aviso de build)

- **Worktree:** `inv-packaging` · rama `chore/packaging`
- **Archivos:** `electron-builder.yml`, `postcss.config.js` → `postcss.config.mjs` (renombrar).
- **Agente:** OpenCode.
- **Tareas:**
  - [x] Excluir del instalador `AGENTS.md`, `CLAUDE.md`, `AUDIT.md`, `ROADMAP.md`, `test/**`, `scripts/**`, `.gitattributes`, `.editorconfig`, `postcss.config.*` y `tailwind.config.*`.
  - [x] Renombrar `postcss.config.js` a `.mjs` sin cambiar su contenido. Esto elimina el aviso `MODULE_TYPELESS_PACKAGE_JSON`.
- **Verificación:**
  - `npm run build 2>&1 | grep -c MODULE_TYPELESS` → `0`.
  - `grep -l "bg-slate-100" out/renderer/assets/*.css` encuentra el CSS, así que Tailwind sigue activo.
  - `npm run build:unpack`, y después `npx asar list dist/win-unpacked/resources/app.asar | grep -v node_modules | grep -Ei '\.md$|test|scripts|data|backups'` no devuelve nada.

---

## Ola 2 — Contratos de dominio en el backend (en paralelo)

Las Olas 2 y siguientes pueden usar `test/helpers/tempDb.mjs` pero no modificarlo. Si necesitan otra utilidad, la crean dentro de su propio archivo de prueba.

### [x] 3. Inventario: enteros y movimientos recientes (#8, #10)

- **Worktree:** `inv-inventory` · rama `fix/inventory-contracts`
- **Archivos:** `backend/modules/inventory/inventoryService.js`, `backend/modules/inventory/dashboardService.js`, `backend/modules/inventory/movementRepository.js`, `backend/modules/inventory/productRepository.js`, `electron/ipc/inventory/productHandlers.js`, `test/inventory.test.mjs` (nuevo).
- **Agente:** Antigravity · Neon · medio. Antes de fusionar: revisión de C3 con Claude Code · Sonnet · bajo (regla 9).
- **Contrato que define:** C3. **Usa:** C1 y C2.
- **Tareas:**
  - [x] Pasar cantidades, mínimos, costos y precios por `toInteger` (C2) antes de comprobar el rango. Importar `ValidationError` desde `backend/shared/validation.js` y volver a exportarlo, para no romper importaciones.
  - [x] Añadir `movementRepository.countSince(isoTimestamp)` y aplicar C3 en `getSummary()`.
  - [x] Formatear con Prettier los 5 archivos.
- **Verificación:**
  - `npm test` (`inventory.test.mjs`): `1.5` y `''` se rechazan y `'3'` se acepta. Una salida mayor que el stock se rechaza sin cambiar nada. No se puede eliminar un producto con movimientos. `recentMovementsCount` vale 12 después de 12 movimientos.
  - `npx eslint` sobre el perímetro sin problemas.

### [x] 4. Ventas: enteros, fechas y filtros (#10 y omisiones de la auditoría)

- **Worktree:** `inv-sales-api` · rama `fix/sales-contracts`
- **Archivos:** `backend/modules/sales/salesService.js`, `backend/modules/sales/salesRepository.js`, `electron/ipc/sales/salesHandlers.js`, `test/sales.test.mjs` (nuevo).
- **Agente:** Antigravity · Neon · alto. Esfuerzo alto porque las pruebas de atomicidad y anulación protegen el stock y el historial existentes.
- **Usa:** C1 y C2. **No edita** repositories de `inventory` (C3).
- **Tareas:**
  - [x] Cantidades y precios por `toInteger`. Usar el `ValidationError` compartido.
  - [x] `sale_date` debe pasar `isIsoDate`. Hoy se acepta cualquier texto que entienda `Date.parse`, lo que rompe la comparación de texto de los reportes.
  - [x] Filtros de reportes: `from` y `to` vacíos o `isIsoDate`. Si `from > to`, lanzar `ValidationError`. `limit` entero entre 1 y 100 (por defecto 10). Hoy `-1` en SQLite significa sin límite.
  - [x] Formatear con Prettier los 3 archivos.
- **Verificación:**
  - `npm test` (`sales.test.mjs`) cubre estos casos:
    - Una venta de 2 líneas descuenta stock y crea 2 salidas.
    - Si la 2.ª línea no tiene stock suficiente, toda la venta se revierte: stock, movimientos y ventas quedan sin cambios.
    - Una venta con el mismo producto en dos líneas descuenta el total.
    - Anular la venta restaura el stock y borra sus movimientos.
    - Se rechazan `1.5`, `'2026-13-01'`, `'1 dic'` y `from > to`.
    - `getSummary` suma correctamente.
  - `npx eslint` sobre el perímetro sin problemas.

### [x] 5. Backups: nombres únicos, rotación y listado (#9, parte 1)

- **Worktree:** `inv-backup` · rama `fix/backup-rotation`
- **Archivos:** `backend/backup/backupService.js`, `electron/ipc/backupHandlers.js` (solo formato), `test/backup.test.mjs` (nuevo).
- **Agente:** Claude Code · Sonnet · medio. La rotación borra archivos: un patrón mal escrito destruye backups reales.
- **Contrato que define:** C4. **Usa:** C1.
- **Tareas:**
  - [x] Nombres con segundos y sufijo si hay colisión. `findMostRecentBackup` usa el patrón de C4.
  - [x] `listBackups()` y rotación con `BACKUP_RETENTION_COUNT = 30`, aplicada después de cada backup correcto.
  - [x] Formatear con Prettier `backupHandlers.js`.
- **Verificación:**
  - `npm test` (`backup.test.mjs`, carpeta temporal con `configureBackupsDir`):
    - Dos backups en el mismo minuto generan dos archivos.
    - Con 32 backups quedan los 30 más recientes.
    - `notas.txt` y `otra.db` siguen ahí.
    - Se reconocen los nombres antiguos sin segundos.
    - El backup automático se omite si hay uno de menos de 24 h.
  - `npx eslint` sobre el perímetro sin problemas.

### [x] 5b. Datos de prueba para desarrollo (`seed:dev`)

- **Worktree:** `inv-seed` · rama `chore/dev-seed`
- **Archivos:** `scripts/seed-dev-db.mjs` (nuevo), `package.json` (solo el script `seed:dev`).
- **Agente:** OpenCode.
- **Usa:** C1 y `scripts/electron-node.mjs` (bloque 1), sin modificarlos. Llama a los servicios con sus firmas actuales, que los bloques 3 y 4 no cambian. Usa solo enteros y fechas `YYYY-MM-DD`, así que también funciona con la validación nueva.
- **Tareas:**
  - [x] Añadir el script `"seed:dev": "node scripts/electron-node.mjs scripts/seed-dev-db.mjs"`.
  - [x] El seed inicializa la BD con `initDatabase(join(process.cwd(), 'data', 'consultorio.db'))`. Se niega a seguir si el archivo ya existe, salvo con `--force`, y nunca usa otra ruta.
  - [x] Generar con los servicios reales (`createProduct`, `registerEntry`, `registerExit`, `createSale`):
    - 15 productos.
    - 100 movimientos directos.
    - 60 ventas de 1 línea, con `sale_date` repartida en los últimos 30 días. Cada venta crea además su salida, así que habrá **160 movimientos** en total.
    - Al terminar, **exactamente 3 productos** con stock bajo.
- **Verificación:**
  - En el worktree, `npm run seed:dev` termina sin errores. Al repetirlo, se niega.
  - `node scripts/electron-node.mjs -e "const D=require('better-sqlite3');const db=new D('data/consultorio.db');console.log(db.prepare('SELECT (SELECT COUNT(*) FROM products) p,(SELECT COUNT(*) FROM movements) m,(SELECT COUNT(*) FROM sales) s,(SELECT COUNT(*) FROM products WHERE quantity<=minimum_quantity) low').get())"` → `{ p: 15, m: 160, s: 60, low: 3 }`.
  - `npx eslint scripts/seed-dev-db.mjs` sin problemas.
- **Al fusionar (en `main`):** añadir `npm run seed:dev` a la sección «Desarrollo» de `AGENTS.md`. Hecho el 2026-12-21.

**Al cerrar la Ola 2 (en `main`):** `npx eslint backend electron scripts test` sin problemas. Hecho el 2026-12-21: 78 pruebas pasan y `npm run build` es correcto.

---

## Ola 3 — Interfaces por vista (en paralelo)

Ningún bloque de esta ola cambia `electron/`, `backend/` ni `src/services/`. Todos aplican el patrón de carga de C7.

**Prueba manual común:** dentro del worktree, `npm run seed:dev && npm run dev`.

### [x] 6. Productos (#7)

- **Worktree:** `inv-ui-products` · rama `fix/ui-products`
- **Archivos:** `src/hooks/useProducts.js`, `src/components/ProductForm.jsx`, `src/pages/Products.jsx`.
- **Agente:** Antigravity · Helio · medio. No va a OpenCode porque arregla una condición de carrera en un hook que usan otras dos vistas.
- **Contrato:** C7. Mantener exacta la forma de `useProducts()`, porque la usan Movimientos y Ventas.
- **Tareas:**
  - [x] Descartar respuestas de búsqueda antiguas con un contador en `useRef`: solo se aplica la respuesta de la última petición.
  - [x] Carga inicial según C7.
  - [x] `ProductForm`: quitar el `useEffect` que copia `initialProduct` al estado. Inicializar el estado una vez y, en `Products.jsx`, montar el formulario con `key={editingProduct?.id ?? 'nuevo'}`.
  - [x] Campos numéricos con `step="1"`, `min="0"` e `inputMode="numeric"`.
  - [x] Formatear con Prettier los 3 archivos.
- **Verificación:**
  - `npx eslint` sobre el perímetro sin problemas; `npm run build`.
  - Prueba manual: editar el producto A y luego el B muestra los datos de B. Crear, editar y eliminar funciona. Un producto con movimientos muestra el error de bloqueo.
  - Revisar en el código que una búsqueda antigua no puede sobrescribir la nueva.

### [x] 7. Movimientos (#6)

- **Worktree:** `inv-ui-movements` · rama `fix/ui-movements`
- **Archivos:** `src/pages/Movements.jsx`, `src/hooks/useMovements.js`, `src/components/MovementForm.jsx`, `package.json`, `package-lock.json`.
- **Agente:** OpenCode.
- **Tareas:**
  - [x] Leer `error` y `loading` de `useProducts()` (C7). Mostrar el error de carga o «Cargando…» **antes** del mensaje «No hay productos».
  - [x] Carga inicial de `useMovements` según C7.
  - [x] `MovementForm`: cantidad con `step="1"`, `min="1"` e `inputMode="numeric"`. Quitar `PropTypes`, porque es el único archivo que lo usa.
  - [x] Ejecutar `npm uninstall prop-types`.
  - [x] Formatear con Prettier los 3 archivos `.jsx`/`.js`.
- **Verificación:**
  - `npx eslint` sobre el perímetro sin problemas; `npm ls prop-types` vacío; `npm run build`.
  - Prueba manual: una entrada de 5 suma al stock. Una salida mayor que el stock muestra el error del backend.
  - Revisar en el código el orden de las ramas error → cargando → vacío.

### [x] 8. Ventas (#5, #6)

- **Worktree:** `inv-ui-sales` · rama `fix/ui-sales`
- **Archivos:** `src/pages/Sales.jsx`, `src/hooks/useSales.js`, `src/hooks/useSalesReports.js`, `src/components/SaleForm.jsx`, `src/components/SalesHistoryTable.jsx`, `src/components/SalesReports.jsx`.
- **Agente:** OpenCode.
- **Tareas:**
  - [x] Mostrar `reports.error`, junto a los reportes, y el error y la carga de productos (C7).
  - [x] Carga inicial de `useSales` y `useSalesReports` según C7.
  - [x] Escapar las comillas en `Sales.jsx:65`.
  - [x] Campos de cantidad y precio en `SaleForm` solo enteros (`step="1"`, `inputMode="numeric"`).
  - [x] Formatear con Prettier los 6 archivos.
- **Verificación:**
  - `npx eslint` sobre el perímetro sin problemas; `npm run build`.
  - Prueba manual: una venta de 2 líneas descuenta stock. Al anularla, el stock se restaura.
  - En reportes, poner `Desde` después de `Hasta` muestra el error del bloque 4. Cambiar la métrica reordena el top.

### [x] 9. Dashboard y navegación

- **Worktree:** `inv-ui-dashboard` · rama `fix/ui-dashboard`
- **Archivos:** `src/pages/Dashboard.jsx`, `src/hooks/useDashboard.js`, `src/components/LowStockTable.jsx`, `src/navigation/AppNavigator.jsx`.
- **Agente:** OpenCode.
- **Usa:** C3, solo lectura. **No edita** `MovementHistoryTable.jsx`.
- **Tareas:**
  - [x] Carga inicial según C7. Conservar el primer mensaje de error en lugar de sobrescribirlo con el siguiente.
  - [x] Cambiar la etiqueta a «Movimientos (últimos 7 días)», según C3. Renombrar también la clave de `CARD_CONFIG`.
  - [x] Escapar las comillas en `Dashboard.jsx:134`.
  - [x] Formatear con Prettier los 4 archivos.
- **Verificación:**
  - `npx eslint` sobre el perímetro sin problemas; `npm run build`.
  - Prueba manual: con los datos de prueba, la tarjeta muestra más de 10 movimientos y la tabla muestra exactamente 10. Hay 3 productos con stock bajo.

**Al cerrar la Ola 3 (en `main`):** `npx eslint .` → **0 problemas**. Hecho el 2026-12-21: 78 pruebas pasan y `npm run build` es correcto.

Notas del cierre:

- Pruebas manuales en la app: hechas el 2026-12-21 con la app compilada y una BD de `seed:dev` en una carpeta temporal. Pasan todas las de los bloques 6–9.
- Pendiente menor (no bloqueante): con el error «La fecha inicial no puede ser posterior a la fecha final», las tarjetas del resumen de ventas siguen mostrando los datos del último rango válido.
- Bloque 7: `prop-types` ya no es dependencia directa, pero `npm ls prop-types` lo sigue mostrando como dependencia transitiva de `eslint-plugin-react`.
- Bloques 7 y 8: «Cargando productos…» solo se muestra en la carga inicial (`productsLoading && products.length === 0`), para que el refresco tras cada operación no desmonte los formularios.

---

## Ola 4 — Backends de restauración y paginación (en paralelo)

### [x] 10. Restaurar y exportar backups: backend e IPC (#9, parte 2)

- **Worktree:** `inv-restore-api` · rama `feat/backup-restore-api`
- **Archivos:** `backend/backup/backupService.js`, `electron/ipc/backupHandlers.js`, `electron/preload.js`, `src/services/backupService.js`, `test/restore.test.mjs` (nuevo).
- **Agente:** Claude Code · Opus · alto. Lo amerita: es la única operación que reemplaza el archivo de la BD, recibe rutas desde la UI y tiene que poder volver atrás si falla.
- **Contrato que define:** C5. **Usa:** C1 y C4.
- **Tareas:**
  - [x] **Validar sobre una copia temporal** en la carpeta de la BD, nunca sobre el archivo original. La copia debe pasar `PRAGMA integrity_check = 'ok'`, tener `1 ≤ user_version ≤ CURRENT_SCHEMA_VERSION` y contener las tablas `products`, `movements`, `sales` y `sale_items`, según su versión.
  - [x] **Orden de la restauración:**
    1. Backup de seguridad con `createManualBackup`.
    2. `wal_checkpoint(TRUNCATE)` y `closeDatabase()`.
    3. Renombrar la copia validada sobre la ruta de la BD y borrar los `-wal` y `-shm` que queden.
    4. `app.relaunch()` y `app.exit(0)` desde el handler.
  
    Si algo falla antes del paso 4, reabrir la BD original con `initDatabase`.
  - [x] Implementar `restoreFromFile()` y `exportCopy()` con `dialog` en el handler. Restringir `fileName` según C5.
  - [x] Añadir `list`, `restore`, `restoreFromFile` y `exportCopy` a `preload.js` y a `src/services/backupService.js`, como funciones explícitas y sin `invoke` genérico.
- **Verificación:**
  - `npm test` (`restore.test.mjs`):
    - Una copia válida reemplaza los datos.
    - Un archivo de bytes aleatorios se rechaza y la BD sigue abierta, con los mismos datos.
    - Se rechaza `user_version = 99`.
    - Se crea el backup de seguridad.
    - Se rechazan `..\x.db` y `C:\x.db`.
  - `npx eslint` sobre el perímetro sin problemas; `npm run build`.
  - Prueba manual con `npm run start` (no `dev`: el reinicio no se reconecta al servidor de Vite):
    1. Datos de prueba, después `await window.api.backup.createManual()` en DevTools.
    2. Crear un producto.
    3. `await window.api.backup.restore('<fileName>')`: la app se reinicia y el producto ya no está.

### [x] 11. Paginación de historiales: backend (#13)

- **Worktree:** `inv-pagination-api` · rama `feat/history-pagination-api`
- **Archivos:** `backend/modules/inventory/movementRepository.js`, `backend/modules/inventory/inventoryService.js`, `backend/modules/sales/salesRepository.js`, `backend/modules/sales/salesService.js`, `test/pagination.test.mjs` (nuevo).
- **Agente:** Antigravity · Neon · medio. Antes de fusionar: revisión de C6 con Claude Code · Sonnet · bajo (regla 9).
- **Contrato que define:** C6. Solo añade funciones: no cambia ninguna existente, ni `findRecent` ni las de reportes.
- **Tareas:**
  - [x] Añadir `findPage({ limit, offset })` y `countAll()` en ambos repositories, con el orden estable de C6.
  - [x] Añadir `getMovementHistoryPage` y `getSalesPage`, que validan `limit` y `offset` con `toInteger`.
- **Verificación:**
  - `npm test` (`pagination.test.mjs`): con 120 movimientos, las páginas de 50, 50 y 20 no se solapan y `total` vale 120. Se rechaza `limit = 0` y también `limit = 201`. El total de ventas coincide con `getAllSales().length`.
  - `npx eslint` sobre el perímetro sin problemas.

**Al cerrar la Ola 4 (en `main`):** hecho el 2026-12-21. Hay 110 pruebas y pasan todas, `npx eslint .` da 0 problemas y `npm run build` es correcto. La revisión de C6 (regla 9, Claude Code · Sonnet · bajo) dio CUMPLE, sin desviaciones.

Notas del cierre:

- Bloque 10: los `-wal`, `-shm` y `-journal` de la BD se borran **antes** del `rename`, no después. Así un fallo todavía se puede revertir y nunca se aplica un `-wal` viejo sobre el archivo restaurado. La validación deja la copia en `journal_mode = DELETE`. Un candado impide dos restauraciones a la vez, y no se permite restaurar desde la BD en uso ni exportar sobre ella. `exportCopy` usa `db.backup` sobre un temporal y luego lo renombra.
- Bloque 10: `backupHandlers.js` envuelve `handleResult` con `handleWithWindow` para que los diálogos sean modales sobre la ventana que llama. `ipcResult.js` no se tocó.
- Prueba manual del bloque 10: hecha el 2026-12-21 con `npm run start` y una BD de `seed:dev` (los comandos se ejecutaron por CDP en la consola del renderer). `createManual()` creó el backup y después se creó un producto (16 productos). `restore(fileName)` devolvió `{ restored: true, safetyBackup }`, la app se reinició sola (renderer nuevo) y el producto ya no estaba (15 productos). El backup de seguridad aparece en `list()`.

---

## Ola 5 — Interfaces de restauración y paginación (en paralelo)

### [x] 12. Restaurar backups: UI

- **Worktree:** `inv-restore-ui` · rama `feat/backup-restore-ui`
- **Archivos:** `src/hooks/useBackup.js`, `src/pages/Backup.jsx`.
- **Agente:** Antigravity · Helio · medio. Es UI, pero su confirmación es lo único que impide restaurar por error.
- **Usa:** C5. **No edita** preload ni servicios.
- **Tareas:**
  - [x] Mostrar la lista de backups (fecha y tamaño), con «Restaurar» en cada fila. Antes de restaurar, `window.confirm` avisa que se creará una copia de seguridad y que la app se reiniciará.
  - [x] Añadir los botones «Restaurar desde archivo…» y «Guardar copia en otro disco…».
  - [x] Quitar el aviso «Restaurar … no está disponible» (`Backup.jsx:115-118`). La lista se actualiza después de crear una copia.
- **Verificación:**
  - `npx eslint` sobre el perímetro sin problemas; `npm run build`.
  - Prueba manual con `npm run start`: crear una copia hace que aparezca en la lista. Restaurarla reinicia la app con los datos anteriores. Elegir un `.txt` renombrado a `.db` muestra el error sin cambiar nada. Exportar crea el archivo en la ruta elegida.

### [x] 13. Paginación de historiales: IPC y UI

- **Worktree:** `inv-pagination-ui` · rama `feat/history-pagination-ui`
- **Archivos:** `electron/preload.js`, `electron/ipc/inventory/movementHandlers.js`, `electron/ipc/sales/salesHandlers.js`, `src/services/movementService.js`, `src/services/salesService.js`, `src/hooks/useMovements.js`, `src/hooks/useSales.js`, `src/pages/Movements.jsx`, `src/pages/Sales.jsx`, `src/components/Pagination.jsx` (nuevo), `backend/modules/inventory/inventoryService.js`, `backend/modules/sales/salesService.js`, `backend/modules/inventory/movementRepository.js`, `backend/modules/sales/salesRepository.js`.
- **Agente:** Claude Code · Sonnet · medio. Toca `preload.js`, que es la superficie de seguridad del renderer, y quita canales en tres capas.
- **Usa:** C6. **No edita** `MovementHistoryTable.jsx` ni `SalesHistoryTable.jsx`: el Dashboard comparte la primera con su prop `movements` actual.
- **Tareas:**
  - [x] Añadir los canales `inventory:movements:getPage` y `sales:getPage`. Quitar `getAll` de preload, de los handlers y de los servicios del renderer. Borrar `getMovementHistory`, `getAllSales` y sus `findAll` solo si `grep` confirma que no les queda ningún consumidor.
  - [x] Crear `Pagination.jsx`, que reciben ambos historiales. El contador de la cabecera muestra `total`, no `items.length`.
  - [x] Al anular la última venta de una página, volver a la página anterior.
- **Verificación:**
  - `grep -rn "movements.getAll\|sales.getAll" src electron` no devuelve nada; `npm test`.
  - `npx eslint` sobre el perímetro sin problemas; `npm run build`.
  - Prueba manual con datos de prueba (bloque 5b): Movimientos muestra «160 movimientos» y 4 páginas de 50, y Ventas 60 en 2 páginas. El Dashboard sigue mostrando 10 últimos.

**Al cerrar la Ola 5 (en `main`):** hecho el 2026-12-21. Las dos ramas se fusionaron sin conflictos. Hay 110 pruebas y pasan todas, `npx eslint .` da 0 problemas y `npm run build` es correcto. `grep -rn "movements.getAll\|sales.getAll" src electron` no devuelve nada. Agentes: bloque 12 con Antigravity · Gemini Helium (`gemini-helium`, «Helio») · medio; bloque 13 con Claude Code · Sonnet 5.5 · medio.

Notas del cierre:

- Bloque 13: se **conservan** `getMovementHistory`, `getAllSales` y los `findAll` de `movementRepository` y `salesRepository`. Les quedan consumidores en `test/inventory.test.mjs`, `test/sales.test.mjs` y `test/pagination.test.mjs`, y ningún archivo de test estaba en el perímetro. Ya no tienen consumidores en `src/` ni en `electron/`. Borrarlos requiere un bloque que pueda editar esos tests.
- Bloque 13: crear un movimiento o una venta vuelve a la página 1. Si una página queda vacía (p. ej. al anular su última venta), el hook pasa a la última página que exista. El contador de Ventas es nuevo («N ventas»).
- Prueba manual: hecha el 2026-12-21 con el build de `main` y una BD de `seed:dev` en un directorio temporal (`cwd` aparte, sin tocar `data/`). La UI se manejó por CDP. Resultados:
  - Movimientos muestra «160 movimientos» y 4 páginas (50/50/50/10). Ventas muestra «60 ventas» en 2 páginas (50/10). El Dashboard sigue mostrando 10 últimos movimientos.
  - Crear una copia la añade a la lista. Ya no aparece el aviso «no está disponible».
  - Un archivo de texto con nombre `backup_*.db`: `confirm` y luego «El archivo seleccionado no es una base de datos válida de esta aplicación.»; la BD queda sin cambios (15 productos).
  - Se creó un producto (16) y se restauró la copia desde su fila: `confirm`, reinicio de la app y 15 productos; se creó el backup de seguridad.
  - **Pendiente:** «Restaurar desde archivo…» y «Guardar copia en otro disco…» abren diálogos nativos que no se pudieron manejar por CDP. Su backend tiene pruebas del bloque 10, pero falta probarlos a mano en la GUI.

---

## Ola 6 — Documentación

### [x] 14. README, manual y AGENTS (#14)

- **Worktree:** `inv-docs` · rama `docs/sales-restore-tests`
- **Archivos:** `README.md`, `MANUAL_USUARIO.md`, `AGENTS.md`.
- **Agente:** OpenCode.
- **Tareas:**
  - [x] `README.md`: dominio `sales`, estructura real (`backend/shared`, `scripts/`, `test/`), rutas de datos en desarrollo y producción, y `npm test` / `npm run seed:dev`.
  - [x] `MANUAL_USUARIO.md`: ventas, precios y costos, anulación, reportes, restauración y copia en otro disco.
  - [x] `AGENTS.md`: añadir al mapa `backend/shared/`, `scripts/`, `test/` y `src/components/Pagination.jsx`. Confirmar que `npm test` y `npm run seed:dev` ya figuran (se añaden al fusionar los bloques 1 y 5b).
- **Verificación:** `grep -n "npm test" README.md AGENTS.md` devuelve resultados. Seguir el manual paso a paso con `npm run start` y confirmar que cada botón y pantalla que nombra existen.

**Al cerrar la Ola 6 (en `main`):** hecho el 2026-12-21. La rama se fusionó sin conflictos. Hay 110 pruebas y pasan todas, `npx eslint .` da 0 problemas, `npx prettier --check` sobre los 3 documentos es correcto y `npm run build` es correcto. `grep -n "npm test" README.md AGENTS.md` devuelve `README.md:164` y `AGENTS.md:25`. Agente: OpenCode · `opencode/big-pickle`.

Notas del cierre:

- Revisión del coordinador: cada botón, pestaña y sección que nombra el manual se comprobó con `grep` en `src/` (Ventas, «Registrar venta», «+ Agregar producto», «Guardar venta», «Ver detalle», «Anular», Reportes «Desde/Hasta», «Copias disponibles», «Restaurar desde archivo…», «Guardar copia en otro disco…», tarjetas del Dashboard, etc.). Se corrigieron tres detalles: la dependencia `sales` → `inventory` en el README, `npm run seed:dev -- --force` y un punto duplicado del Dashboard en el manual.
- **Pendiente:** el recorrido del manual en la GUI con `npm run start` no se hizo; la verificación fue contra el código fuente. Se puede hacer junto con la prueba manual pendiente de los diálogos nativos de la Ola 5.

---

## Bloque sin ola (bloqueado hasta recibir el recurso)

### [x] 15. Icono propio (#15)

- **Worktree:** `inv-icon` · rama `chore/app-icon`
- **Archivos:** `build/icon.ico`, `build/icon.png`, `build/icon.icns`, `resources/icon.png`. Ningún otro bloque los toca, así que puede correr junto a cualquier ola.
- **Agente:** OpenCode.
- **Requiere:** un logo del consultorio (PNG de 1024×1024).
- **Verificación:** `npm run build:win`; el instalador y el acceso directo muestran el icono nuevo.

**Al fusionar (en `main`):** hecho el 2026-12-21, en dos fusiones sin conflictos. Solo cambian los cuatro archivos del perímetro.

- Primera versión (`c11be86`): el logo tenía fondo blanco opaco y ocupaba alrededor de la mitad del lienzo, así que a 16 y 32 px se veía diminuto y dentro de un cuadro blanco.
- Segunda versión: los iconos se regeneraron con OpenCode (Pillow) a partir de `Logo_oficial.png`, que tiene fondo transparente y el logo más grande. Ese archivo se queda sin rastrear en el worktree. `build/icon.png` y `resources/icon.png` son el mismo PNG RGBA de 1024×1024. `icon.ico` tiene 7 tamaños, de 16 a 256 (32 bpp con alfa), e `icon.icns` va de 16 a 1024. Las esquinas son transparentes. `npm run build:win` es correcto, y el icono extraído de `Inventario Consultorio.exe` es el nuevo. Se lee bien sobre fondos claros y oscuros desde 32 px; a 16 px los trazos finos quedan tenues, pero el logo se distingue.
- **Pendiente:** confirmar el icono del acceso directo después de instalar, junto con las comprobaciones en Windows del Cierre.

---

## Ola 7 — Auditoría final

### [x] 16. Auditoría de seguridad e integridad

- **Worktree:** `inv-final-audit` · rama `docs/final-audit`
- **Archivos:** `AUDIT.md`. Es una auditoría de solo lectura: no corrige código. Cada hallazgo se convierte en un bloque nuevo de este roadmap.
- **Agente:** Claude Code · Opus · medio.
- **Tareas:**
  - [x] Revisar `git diff 44fef84..main` con estas preguntas:
    - ¿Expone `preload.js` solo funciones explícitas?
    - ¿Hay algún handler que acepte rutas del renderer?
    - ¿Puede fallar la restauración a medio camino?
    - ¿La rotación respeta el patrón de C4?
    - ¿Las migraciones son transaccionales?
    - ¿Llega algún decimal a la BD?
  - [x] Comprobar que los contratos C1–C7 se cumplen en el código final.
  - [x] Actualizar `AUDIT.md`: marcar como resueltos los puntos #2–#15 que corresponda y añadir los hallazgos nuevos.
- **Verificación:** `npm test`; `npx eslint .` sin problemas; cada punto de `AUDIT.md` §3 está marcado como resuelto o tiene un bloque asignado.

**Al cerrar la Ola 7 (en `main`):** hecho el 2026-12-21. La rama se fusionó sin conflictos. Hay 110 pruebas y pasan todas, `npx eslint .` da 0 problemas y `npm run build` es correcto. Agente: Claude Code · Opus 5.5 · medio.

Notas del cierre:

- Resultado (`AUDIT.md` §5): las seis preguntas tienen respuesta con evidencia, y los contratos C1–C7 se cumplen. C5 se cumple salvo por N1 y N2. #2–#14 están resueltos y #15 sigue en el bloque 15.
- Hay 8 hallazgos nuevos, N1–N8 (uno de severidad media y siete de baja), y se convirtieron en los bloques 17–21 (Olas 8 y 9). El coordinador comprobó en el código N1 (la validación solo mira nombres de tabla en `sqlite_master`) y N3 (`useBackup.js` interpola el objeto `safetyBackup` entero).
- Las verificaciones manuales pendientes (`AUDIT.md` §5.4) se añaden al Cierre.

---

## Ola 8 — Correcciones de la auditoría (en paralelo)

Los bloques 17, 18 y 19 no comparten archivos. El detalle de cada hallazgo (dónde está, el escenario de fallo y la propuesta) está en `AUDIT.md` §5.3.

### [x] 17. Restauración robusta (N1, N2, N4)

- **Worktree:** `inv-restore-hardening` · rama `fix/restore-hardening`
- **Archivos:** `backend/backup/backupService.js`, `electron/ipc/backupHandlers.js`, `test/restore.test.mjs`, `test/backup.test.mjs`.
- **Agente:** Claude Code · Opus · medio. Es la operación que reemplaza la BD.
- **Usa:** C1, C4 y C5 sin cambiar sus firmas.
- **Tareas:**
  - [x] N1: en `validateDatabaseCopy`, migrar la copia temporal con `runMigrations` y comparar sus tablas y columnas (`PRAGMA table_info`) con una BD en memoria migrada desde cero. Exigir también que `PRAGMA foreign_key_check` venga vacío. Si algo falla, lanzar `ValidationError` sin tocar la BD.
  - [x] N2: si la reapertura de la BD original falla, lanzar un `ValidationError` con un mensaje claro y programar `scheduleRelaunch()` también en ese caso.
  - [x] N4: crear una cola única para `createManualBackup`, `exportDatabaseCopy` y `restoreFromPath`, y reservar el nombre con `openSync(path, 'wx')` antes de `db.backup`.
- **Verificación:** `npm test` con los casos de `AUDIT.md` §5.3: una v1 con `cost_price` ya existente, una v2 sin `sale_price` y una con huérfanos en `sale_items` se rechazan y la BD queda intacta. Una v1 legítima se restaura y queda en v2. Dos backups simultáneos crean nombres distintos y la restauración espera al backup en curso. `npx eslint` sobre el perímetro sin problemas.

### [x] 18. Mensajes de UI pendientes (N3, N6)

- **Worktree:** `inv-ui-messages` · rama `fix/ui-messages`
- **Archivos:** `src/hooks/useBackup.js`, `src/hooks/useSalesReports.js`.
- **Agente:** OpenCode.
- **Usa:** C5 y C7 sin modificarlos.
- **Tareas:**
  - [x] N3: usar `result.data.safetyBackup.fileName` en los dos mensajes de restauración.
  - [x] N6: si hay un error, volver a `emptySummary` y `[]` en la carga inicial y en `refresh`.
- **Verificación:** `npx eslint` sobre el perímetro sin problemas; `npm run build`. Prueba manual: el aviso de restauración muestra `backup_YYYY-MM-DD_HHMMSS.db`, y con `Desde` posterior a `Hasta` no se muestra el resumen del rango anterior.

### [x] 19. Topes de cantidades y montos (N5)

- **Worktree:** `inv-value-caps` · rama `fix/value-caps`
- **Archivos:** `backend/modules/inventory/inventoryService.js`, `backend/modules/sales/salesService.js`, `test/inventory.test.mjs`, `test/sales.test.mjs`.
- **Agente:** Antigravity · Neon · medio.
- **Usa:** C2 sin modificarlo.
- **Tareas:**
  - [x] Aplicar topes después de `toInteger`: cantidades ≤ 1 000 000 y montos ≤ 1 000 000 000. También al stock que resulta de una entrada.
- **Verificación:** `npm test`: el tope + 1 en cantidad, precio y costo, y una entrada que haría pasar el stock del tope, se rechazan sin cambios en la BD. `npx eslint` sobre el perímetro sin problemas.

**Al cerrar la Ola 8 (en `main`):** hecho el 2026-12-21. Las tres ramas se fusionaron sin conflictos. Hay 130 pruebas y pasan todas (12 nuevas del bloque 17 y 8 del bloque 19), `npx eslint .` da 0 problemas y `npm run build` es correcto. Agentes: bloque 17 con Claude Code · `claude-opus-5-5` · medio; bloque 18 con OpenCode (modelo de su configuración); bloque 19 con Antigravity · `gemini-4-neon-medium`.

- Bloque 17: `REQUIRED_TABLES_BY_VERSION` se eliminó porque la comparación con el esquema de referencia la reemplaza; la comparación incluye también `PRAGMA foreign_key_list`. El backup automático también pasa por la cola. Una segunda restauración simultánea se sigue rechazando con «en curso» en lugar de encolarse.
- **Pendiente:** la prueba manual del bloque 18 en la GUI (aviso con `backup_YYYY-MM-DD_HHMMSS.db` y rango `Desde` &gt; `Hasta`) no se hizo; se verificó contra el código. Se puede hacer junto con las pruebas manuales del Cierre.

---

## Ola 9 — Limpieza y defensa en profundidad (en paralelo)

### [x] 20. Limpieza de API sin consumidor (N7)

- **Worktree:** `inv-api-cleanup` · rama `chore/api-cleanup`
- **Archivos:** `backend/modules/inventory/inventoryService.js`, `backend/modules/inventory/movementRepository.js`, `backend/modules/sales/salesService.js`, `backend/modules/sales/salesRepository.js`, `test/inventory.test.mjs`, `test/sales.test.mjs`, `test/pagination.test.mjs`.
- **Agente:** Antigravity · Neon · medio. Va después del bloque 19 porque comparte archivos con él.
- **Usa:** C3 y C6. `findRecent` conserva su firma.
- **Tareas:**
  - [x] Pasar las pruebas a `getMovementHistoryPage` y `getSalesPage`.
  - [x] Borrar `getMovementHistory`, `getAllSales` y los dos `findAll`.
  - [x] Añadir `, movements.id DESC` a `findRecent` y `findByProductId`.
- **Verificación:** `grep -rn "getMovementHistory\b\|getAllSales\|findAll()" backend test` solo devuelve `productRepository.findAll`. `npm test`; `npx eslint` sobre el perímetro sin problemas.

### [x] 21. Validación del remitente IPC (N8, opcional)

- **Worktree:** `inv-ipc-sender` · rama `fix/ipc-sender`
- **Archivos:** `electron/ipc/ipcResult.js`, `electron/ipc/backupHandlers.js`, `electron/ipc/systemHandlers.js`.
- **Agente:** Claude Code · Sonnet · bajo. Va después del bloque 17 porque comparte `backupHandlers.js` con él.
- **Tareas:**
  - [x] En `handleResult` y `handleWithWindow`, rechazar las llamadas cuyo `event.senderFrame` no sea el frame principal de la app (mismo criterio que `isAppUrl` en `main.js`).
- **Verificación:** `npm run build` y `npm run start`: todas las vistas funcionan. `npx eslint` sobre el perímetro sin problemas.

**Al cerrar la Ola 9 (en `main`):** hecho el 2026-12-21. Las dos ramas se fusionaron sin conflictos. Hay 131 pruebas y pasan todas (1 nueva del bloque 20: desempate por `movements.id DESC`), `npx eslint .` da 0 problemas y `npm run build` es correcto. Agentes: bloque 20 con Antigravity · `gemini-4-neon-medium`; bloque 21 con Claude Code · `claude-sonnet-5-5` · bajo.

- Bloque 20: el `grep` de la verificación solo devuelve `productRepository.findAll` y sus dos usos en `inventoryService.js`; `src/` y `electron/` no llamaban a las funciones borradas.
- Bloque 21: `ipcResult.js` exporta `isTrustedSender(event)` y `rejectUntrustedSender(event)`. Un remitente rechazado recibe `{ success: false, message: 'Solicitud no autorizada.' }` y se registra con `console.warn`. `backupHandlers.js` no cambió, porque `handleWithWindow` delega en `handleResult` y la validación se hace una sola vez, antes de abrir diálogos. `system:ping` aplica la misma validación. `isAppUrl` queda duplicado en `ipcResult.js` porque `main.js` no estaba en el perímetro.
- **Pendiente:** `npm run start` arrancó sin avisos de remitente rechazado, pero no se recorrieron las vistas en la GUI ni se probó `npm run dev`. Se puede hacer junto con las pruebas manuales del Cierre.

---

## Cierre (en `main`)

- [x] `npx eslint .` sin problemas.
- [x] `npm test` y `npm run build` correctos.
- [x] `npm run build:win`. Comprobaciones en Windows:
  - [x] Instalar, crear un producto y cerrar.
  - [x] Reinstalar encima y confirmar que el producto sigue.
  - [x] Restaurar un backup.
  - [x] Abrir la app dos veces y confirmar que hay una sola ventana.
- [x] Pruebas manuales pendientes (`AUDIT.md` §5.4): «Restaurar desde archivo…» y «Guardar copia en otro disco…» con los diálogos nativos, y recorrer `MANUAL_USUARIO.md` en la GUI con `npm run start`.

**Comprobaciones automáticas del 2026-12-22**, sobre `main` en `47e0355`: 131 pruebas pasan, `npx eslint .` da 0 problemas y `npm run build` y `npm run build:win` son correctos.

Las pruebas en Windows se hicieron con el instalador en modo silencioso (`/S`) y manejando la app instalada por CDP (`--remote-debugging-port`):

- **Instalación:** el instalador se ejecutó encima de una instalación previa, no en un equipo limpio. Se creó un producto, se registró una venta y la app se cerró.
- **Reinstalación:** al reinstalar encima, el producto y la venta siguen ahí.
- **Restauración:** se restauró un backup sin datos y la app se reinició sola con 0 productos. Después se restauró un backup manual y el producto volvió. Cada restauración creó su copia previa.
- **Una sola instancia:** al abrir la app por segunda vez no apareció otra ventana ni otro proceso.
- **Bloque 21:** todas las llamadas IPC y las cinco vistas funcionan en la app instalada (`file://`) y con `npm run dev` (`http://localhost:5173`), sin avisos de remitente rechazado.
- **Bloque 18:** el aviso de restauración muestra `backup_YYYY-MM-DD_HHMMSS.db`. Con «Desde» posterior a «Hasta» aparece el error y las tarjetas vuelven a 0. Esto también resuelve la nota menor del bloque 9.
- **Bloque 15:** los accesos directos del escritorio y del menú Inicio usan el icono 0 de `Inventario Consultorio.exe`, que es el nuevo. `resources/icon.png` está en `app.asar.unpacked`.
- La BD de producción del equipo se copió antes de las pruebas y se dejó igual que estaba al terminar.

**Pruebas manuales:** hechas por el usuario el 2026-12-23: los dos diálogos nativos («Restaurar desde archivo…» y «Guardar copia en otro disco…»), el recorrido de `MANUAL_USUARIO.md` en la GUI y el icono en la barra de tareas y en los accesos directos.

**Después del Cierre, antes del tag:**
- **Icono de la ventana:** `electron/main.js` pasa `resources/icon.png` al `BrowserWindow` mediante `?asset`, para que también se vea en desarrollo.
- **Rediseño visual C'MINE** (`inv-ui-cmine`, fusionado en `183dcdc`): solo cambia la UI (páginas, componentes, estilos, Tailwind y la fuente Kumbh Sans incluida). No toca hooks, servicios, `electron/` ni `backend/`. Las tres confirmaciones `window.confirm` pasaron a `ConfirmDialog`.
- **Repositorio:** `AGENTS.md`, `CLAUDE.md`, `AUDIT.md`, este roadmap, las especificaciones, `PRODUCT.md`, `DESIGN.md`, `.impeccable/` y `.gemini/` dejaron de estar en git (`ea26a2d`, `e8a4d53`). Siguen como documentos locales.

**Versión v0.1.0** (2026-12-23): el tag `v0.1.0` apunta a `e8a4d53`. Comprobado sobre ese commit: 131 pruebas pasan, `npx eslint .` da 0 problemas y `npm run build:win` es correcto. El `app.asar` incluye el rediseño y no incluye documentos locales, BDs ni backups. El release de GitHub adjunta solo `inventario-consultorio-0.1.0-setup.exe`.

## Decisiones pendientes (no son bloques)

- [x] **Ventas antiguas con fecha UTC** (#1): no aplica. Cerrada el 2026-12-21: no hay datos reales de la doctora, solo BDs simuladas, así que no hay ventas antiguas que corregir.
- [x] **Decimales ya guardados:** no aplica. Cerrada el 2026-12-21: no hay BD real sobre la que ejecutar la consulta en solo lectura, y desde la Ola 2 los servicios solo aceptan enteros (`toInteger`, C2). No hace falta una migración v3. Si una BD simulada tiene decimales, se borra y se regenera con `npm run seed:dev`.

- **Retención de backups:** 30 por defecto (C4). Ajustar si la doctora prefiere otro número.
- **Ventas con fecha futura:** hoy se aceptan. El bloque 4 solo valida el formato.

## Fuera de alcance

- Exportar reportes (`VENTAS_SPEC.md` §1), la tabla `users` y la API sin consumidor (`system.ping`, `products.getById`, `movements.getByProduct`).
- `"type": "module"` en `package.json`: el aviso era de `postcss.config.js` (bloque 2), y el cambio rompería el preload con sandbox.
- Bundle del renderer de 744 kB: no se ha medido ningún problema.

## Notas sobre AGENTS.md

Correcciones aplicadas en `main` el 2026-12-21, antes de la Ola 1:

- Rutas de la BD y de los backups en desarrollo y en producción.
- Los hooks llaman a `src/services/`, no a `window.api`.
- Los iconos del instalador están en `build/`, y `resources/` solo tiene `icon.png`.
- El mapa incluye ahora `out/` y los documentos del proyecto.

Pendientes:

- [x] **Al fusionar el bloque 1:** sustituir la línea «Tests» (marcada como pendiente) por `npm test`. Hecho el 2026-12-21.
- [x] **Al fusionar el bloque 5b:** añadir `npm run seed:dev`. Hecho el 2026-12-21.
- [x] **Bloque 14:** añadir al mapa `backend/shared/`, `scripts/`, `test/` y `Pagination.jsx`. Hecho el 2026-12-21.