# AUDIT.md — Auditoría técnica (2026-12-15, actualizada en la auditoría final del 2026-12-21)

> **Estado: CERRADA en la versión v0.1.0** (tag `v0.1.0`, 2026-12-23). Todos los hallazgos están resueltos y las verificaciones manuales de §5.4 están hechas. El resumen está en la [sección 6](#6-cierre-en-la-versión-v010).

La auditoría original es del 2026-12-15. La sección 5 recoge la auditoría final de seguridad e integridad (bloque 16 de `ROADMAP.md`), hecha sobre `44fef84..2b18f15` (Olas 0–6 fusionadas en `main`). Los números de línea de las secciones 1–3 que no se marcan como resueltos se revisaron contra el código final.

## 1. Puntos de entrada y flujo

- **Main:** `electron/main.js` → bloqueo de instancia única → `initDatabase(ruta)` (migraciones) → `configureBackupsDir` → `registerIpcHandlers()` → backup automático (sin `await`) → ventana. Si la BD falla, se muestra `dialog.showErrorBox` y la app se cierra sin abrir ventana (`electron/main.js:138-153`).
- **Preload:** `electron/preload.js` expone `window.api` (contextIsolation + sandbox), solo con funciones explícitas.
- **Renderer:** `src/index.html` → `src/main.jsx` → `src/App.jsx` → `src/navigation/AppNavigator.jsx` (navegación por `useState`, rutas en `routes.js`).
- **Flujo:** `pages/` → `hooks/` → `services/` → `window.api` → `electron/ipc/*` → `backend/modules/*Service` → `*Repository` → SQLite.
- El dashboard es la excepción: `dashboardService.js` es de solo lectura sobre los repositories.
- Respuesta IPC: `{ success, data | message }` (`electron/ipc/ipcResult.js`); `system:ping` devuelve el objeto sin envolver.

## 2. Funcionalidades

**Completas (UI → SQLite, verificado por lectura de código y por las pruebas manuales registradas en `ROADMAP.md`):**

- Productos: listar, buscar, crear, editar, eliminar (bloqueado si tiene movimientos).
- Movimientos: entradas, salidas (valida stock) e historial paginado.
- Ventas: multilínea, historial paginado con detalle, anulación y reportes por fecha/métrica.
- Dashboard: conteos, stock bajo, movimientos de los últimos 7 días, últimos 10 movimientos, ingreso de hoy y ganancia total.
- Backup manual y automático (máx. uno cada 24 h), con rotación de 30 copias.
- Restaurar un backup de la lista o desde un archivo, y guardar una copia en otro disco (bloques 10 y 12).

**Incompletas o ausentes:**

- Exportar reportes: fuera de alcance (`VENTAS_SPEC.md` §1).
- Tabla `users` creada sin uso (`backend/database/database.js:57`), prevista para el futuro.

**Botones muertos y TODOs:** no se encontraron botones sin acción ni marcas TODO/FIXME/HACK.
**API sin consumidor en la UI:** `system.ping`, `products.getById`, `movements.getByProduct` (fuera de alcance, `ROADMAP.md`).

## 3. Errores y deuda (por prioridad)

### Alta

1. ~~Fecha en UTC en vez de local~~ **Corregido** (`src/utils/date.js`, `salesService.js`). No hay ventas antiguas que corregir: no hay datos reales todavía (decisión cerrada en `ROADMAP.md`).
2. ~~Migraciones sin transacción~~ **Resuelto** (bloque 1, `84720a4`). Cada migración y su `user_version` corren en una sola `db.transaction` (`backend/database/database.js:130-136`). Probado en `test/database.test.mjs` con una migración inyectada que falla.
3. ~~Fallo de BD silenciado~~ **Resuelto** (bloque 1, `84720a4`). `initDatabase` asigna la instancia solo si la migración termina bien y, si falla, cierra el handle (`database.js:156-168`). `main.js:138-153` muestra el error y cierra la app sin ventana ni backup.
4. ~~Sin pruebas~~ **Resuelto** (bloque 1, `84720a4`, y pruebas de los bloques 3, 4, 5, 10 y 11). `npm test` ejecuta 110 pruebas con el Node de Electron.

### Media

5. ~~Error de reportes nunca mostrado~~ **Resuelto** (bloque 8, `fbb99e7`). `src/pages/Sales.jsx:126-128` muestra `reports.error`. Queda un detalle menor: ver N6.
6. ~~Errores al cargar productos no se muestran~~ **Resuelto** (bloques 7 y 8, `b8de702`, `fbb99e7`). `Movements.jsx:70-72` y `Sales.jsx:74-76` muestran el error y «Cargando…» antes de «No hay productos».
7. ~~Búsqueda sin control de orden~~ **Resuelto** (bloque 6, `3e23a54`). Contador en `useRef` (`src/hooks/useProducts.js:11-23`).
8. ~~"Movimientos recientes" cuenta como máximo 10~~ **Resuelto** (bloque 3, `15e873b`). La tarjeta cuenta los movimientos de los últimos 7 días sin tope (`dashboardService.js:13-20`, C3).
9. ~~Backups sin rotación ni restauración~~ **Resuelto** (bloques 5, 10 y 12: `ee0ebaf`, `b60d7c5`, `891d22b`). Hay nombres únicos, una rotación de 30, restauración con backup de seguridad y una copia en otro disco («Guardar copia en otro disco…»). Copiar fuera del disco sigue siendo manual. Ver N1, N2 y N4.
10. ~~El backend acepta decimales~~ **Resuelto** (bloques 3 y 4, `15e873b`, `47f15f0`). Todas las cantidades y montos pasan por `toInteger` (C2). Falta un tope superior: ver N5.
11. ~~`electron-builder.yml` no excluye la documentación interna~~ **Resuelto** (bloque 2, `826b34d`). `electron-builder.yml:17-26`.

### Baja

12. ~~`shell.openExternal` sin validar protocolo; sin instancia única~~ **Resuelto** (bloque 1, `84720a4`). Solo se abren URLs `https:` (`main.js:28-34`, `76-81`), se bloquea `will-navigate` fuera de la app (`main.js:88-92`) y `requestSingleInstanceLock` enfoca la ventana existente (`main.js:122-127`).
13. ~~Historiales sin paginación~~ **Resuelto** (bloques 11 y 13, `a088b9c`, `caa8b1d`). Canales `getPage` (C6) y `src/components/Pagination.jsx`. Quedan funciones sin consumidor en la app: ver N7.
14. ~~`README.md` desactualizado~~ **Resuelto** (bloque 14, `5917bb8`).
15. Icono genérico de Electron (según `README.md` §11). **Pendiente: bloque 15**, bloqueado hasta recibir el logo del consultorio (PNG de 1024×1024).

## 4. Compilación y linter

**Estado final (2026-12-21, rama `docs/final-audit`):**

- `npx eslint .`: ✅ 0 problemas (ni errores ni advertencias).
- `npm test`: ✅ 110 pruebas, 110 pasan, 0 fallan.
- Build: correcto en cada cierre de ola (`ROADMAP.md`). El aviso `MODULE_TYPELESS_PACKAGE_JSON` desapareció al renombrar `postcss.config.mjs` (bloque 2). No se ha probado `build:win`: está en el «Cierre» del roadmap.

**Estado original (2026-12-15), conservado como referencia:** `eslint .` daba 74 errores (`react/prop-types` 64, `react-hooks/set-state-in-effect` 6, `react/no-unescaped-entities` 4) y 1745 advertencias (1730 de CRLF). Se resolvieron así: `.gitattributes` y la desactivación de `react/prop-types` (Ola 0), el patrón de carga C7 (Ola 3) y Prettier en cada bloque.

## 5. Auditoría final de seguridad e integridad (bloque 16)

### 5.1 Preguntas del bloque 16

1. **¿Expone `preload.js` solo funciones explícitas?** Sí. `electron/preload.js:6-47` define un objeto con funciones por canal fijo. No expone `ipcRenderer`, `send`, `on` ni un `invoke(channel, …)` genérico, y `contextBridge.exposeInMainWorld('api', api)` (`preload.js:51`) solo publica ese objeto. Los canales `getAll` de movimientos y ventas ya no existen (`preload.js:18-25`, `39-46`). La ventana usa `contextIsolation: true`, `nodeIntegration: false` y `sandbox: true` (`main.js:60-65`), y `src/index.html:8-9` fija una CSP `script-src 'self'`.
2. **¿Hay algún handler que acepte rutas de archivo desde el renderer?** No. `backup:restore` recibe solo un nombre (`electron/ipc/backupHandlers.js:87-94`). `resolveBackupFilePath` rechaza separadores, `..`, rutas absolutas y nombres fuera del patrón C4, y vuelve a comprobar que el resultado esté en la carpeta de backups (`backend/backup/backupService.js:232-263`). `backup:restoreFromFile` y `backup:exportCopy` no reciben argumentos: la ruta sale del diálogo nativo de Main (`backupHandlers.js:48-74`). Los demás handlers reciben ids, payloads y filtros (`electron/ipc/inventory/*.js`, `electron/ipc/sales/salesHandlers.js`).
3. **¿Puede fallar la restauración a medio camino?** Con un archivo válido, no deja la BD inconsistente. La copia se valida en un temporal (`backupService.js:343-349`). Antes de cerrar la BD se crea el backup de seguridad (`backupService.js:351`). Los `-wal`/`-shm` se borran antes de un `rename` atómico (`backupService.js:353-362`), y cualquier fallo antes del `rename` reabre la BD original (`backupService.js:365-375`). Quedan dos huecos:
   - **N1:** la validación solo comprueba nombres de tabla, así que un archivo ajeno puede pasarla e impedir que la app arranque después del reinicio.
   - **N2:** si la reapertura de la BD original falla, la app sigue abierta sin BD y sin avisarlo.
4. **¿La rotación respeta el patrón de C4?** Sí. `rotateBackups` solo recibe las entradas de `readBackupEntries`, que filtra con `BACKUP_FILE_PATTERN` (idéntico al de C4) y exige `isFile()` (`backupService.js:33`, `87-115`, `128-137`). La rotación solo corre tras un `db.backup` correcto (`backupService.js:156-157`). `test/backup.test.mjs` comprueba que `notas.txt` y `otra.db` sobreviven. Los temporales de restauración/exportación (`.restore-*.tmp`, `.export-*.tmp`) no casan con el patrón y se borran en el `catch`.
5. **¿Las migraciones son transaccionales?** Sí. Cada migración corre en su propia `db.transaction` junto con `PRAGMA user_version` (`database.js:130-136`). Una versión futura se rechaza antes de tocar nada (`database.js:113-118`). Nota para el futuro: una migración que tenga que reconstruir una tabla necesita `foreign_keys = OFF`, y ese PRAGMA no tiene efecto dentro de una transacción. Hoy no aplica.
6. **¿Llega algún decimal a la BD?** No.
   - Cantidades, mínimos, costos y precios pasan por `toInteger` (`backend/shared/validation.js:18-33`) en `inventoryService.js:39-71` y `salesService.js:46-60`, `145-152`.
   - `unit_cost` es una copia de `products.cost_price`, que ya es entero (`salesService.js:178`). El stock se recalcula sumando o restando enteros (`inventoryService.js:187`, `217`; `salesService.js:168`).
   - Los ids no se validan como enteros. Solo se usan en `WHERE`, y en ventas se escribe el `product.id` leído de la BD (`salesService.js:164`), así que un id `1.5` no encuentra el producto. En entradas y salidas se escribe el `id` recibido (`inventoryService.js:189`, `219`), pero solo después de encontrar el producto con ese mismo id.
   - El único valor real es `margin`, que se calcula en una consulta y no se guarda (`salesRepository.js:139-143`). Ver N5 (falta tope superior).

### 5.2 Contratos C1–C7 en el código final

| Contrato                        | Estado                | Evidencia                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1 — Inicialización de datos    | ✅ Cumple             | `grep -rn "from 'electron'" backend/` no devuelve nada. `initDatabase` activa WAL y FK, migra y asigna la instancia solo si todo sale bien, y si falla cierra y relanza el error (`database.js:146-169`). `getDatabase`/`getDatabasePath` lanzan error sin BD (`database.js:171-184`). `runMigrations(db, list)` usa transacción por migración y rechaza versiones futuras (`database.js:110-137`). `configureBackupsDir` existe y sin él las funciones lanzan error (`backupService.js:41-56`). Rutas exactas en `main.js:13-25`. |
| C2 — Validación compartida      | ✅ Cumple             | `backend/shared/validation.js:6-33` (`ValidationError` con `name = 'ValidationError'`, `toInteger` con el mensaje del contrato) y `:43-63` (`isIsoDate`). Lo importan `inventoryService.js:2`, `salesService.js:2` y `backupService.js:21`. `sales` no importa `inventoryService`.                                                                                                                                                                                                                                                 |
| C3 — Resumen del dashboard      | ✅ Cumple             | Forma `{ totalProducts, lowStockCount, recentMovementsCount }` (`dashboardService.js:13-20`). `getRecentMovements` devuelve 10 (`:9`, `:31-39`). `countSince` se añadió sin cambiar firmas (`movementRepository.js:32-36`). Desviación menor sin efecto: el límite de 7 días se calcula en JS con `toISOString()` (`dashboardService.js:16`) y no con `STRFTIME` de SQLite. El formato es el mismo (`YYYY-MM-DDTHH:MM:SS.SSSZ`) y el reloj también.                                                                                |
| C4 — Backups                    | ✅ Cumple             | Nombre con segundos y sufijo `-N` (`backupService.js:58-77`). Patrón idéntico al del contrato (`:33`). `listBackups()` devuelve `{ fileName, sizeBytes, createdAt }`, del más reciente al más antiguo (`:117-124`). `BACKUP_RETENTION_COUNT = 30` se aplica tras cada backup correcto (`:34`, `:156-157`).                                                                                                                                                                                                                         |
| C5 — Restauración y exportación | ✅ Cumple (con N1/N2) | Los métodos de `window.api.backup` coinciden con la tabla (`preload.js:31-38`). `restore` devuelve `{ restored: true, safetyBackup }` (`backupService.js:364`) y el reinicio llega a los 500 ms (`backupHandlers.js:11`, `20-25`). Los diálogos se abren en Main (`backupHandlers.js:48-74`). Las restricciones de `fileName` están en `backupService.js:232-263`. Ante un fallo, la BD sigue abierta y sin cambios, salvo los casos N1 y N2.                                                                                      |
| C6 — Paginación                 | ✅ Cumple             | `getMovementHistoryPage` (`inventoryService.js:234-241`) y `getSalesPage` (`salesService.js:233-240`) devuelven `{ items, total, limit, offset }` y validan `limit` 1–200 (por defecto 50) y `offset` ≥ 0. El orden es estable: `movementRepository.js:41` y `salesRepository.js:44`. Los `items` de ventas conservan `item_count` y `total`. `getMovementHistory`/`getAllSales` se conservaron porque las usan las pruebas (nota del cierre de la Ola 5; ver N7).                                                                 |
| C7 — Hooks de UI                | ✅ Cumple             | `loading` empieza en `true`, y el efecto aplica el resultado en `.then` con `let active` y su limpieza en `useProducts.js:35-52`, `useMovements.js:18-42`, `useSales.js:18-43`, `useSalesReports.js:41-71`, `useDashboard.js:86-95` y `useBackup.js:14-28`. `refresh` sigue disponible. La forma de `useProducts()` es exacta (`useProducts.js:121-133`). Movimientos y Ventas leen `error`/`loading` sin modificar el hook. `npx eslint .` da 0 problemas, también de `set-state-in-effect`.                                      |

### 5.3 Hallazgos nuevos

Cada hallazgo propone un bloque nuevo para el roadmap. Los bloques 17, 18 y 19 no comparten archivos, así que pueden ir en paralelo en una misma ola. El 20 comparte archivos con el 19 y va en la ola siguiente.

#### Media

**N1. La restauración valida solo nombres de tabla: un archivo ajeno puede impedir que la app arranque.**

- **Dónde:** `backend/backup/backupService.js:269-318` (`validateDatabaseCopy`) y `:187-190` (`REQUIRED_TABLES_BY_VERSION`).
- **Descripción:** la copia se acepta si pasa `integrity_check`, tiene `1 ≤ user_version ≤ 2` y contiene tablas con los nombres esperados. No se comprueban las columnas, las claves foráneas ni que las migraciones pendientes se puedan aplicar. Las migraciones corren después del reinicio, cuando el archivo ya está reemplazado.
- **Escenario de fallo:** con «Restaurar desde archivo…», la doctora elige un `.db` de otro programa (o una prueba hecha a mano) con `user_version = 1` y una tabla `products` que ya tiene la columna `cost_price` (o una tabla `sales`). La validación lo acepta, la app reinicia y la migración v2 falla (`duplicate column name` o `table sales already exists`). `main.js:141-152` muestra el error y cierra la app, y eso se repite en cada arranque. El backup de seguridad existe, pero no se puede restaurar desde la UI: hay que mover archivos a mano en `userData`. Con `user_version = 2` y columnas que faltan, la app arranca, pero cada pantalla falla con «Ocurrió un error inesperado» hasta que se restaura otra copia.
- **Bloque propuesto — 17. Restauración robusta (N1, N2, N4)**
  - **Archivos:** `backend/backup/backupService.js`, `electron/ipc/backupHandlers.js`, `test/restore.test.mjs`, `test/backup.test.mjs`.
  - **Agente:** Claude Code · Opus · medio. Es la operación que reemplaza la BD.
  - **Usa:** C1, C4 y C5 sin cambiar sus firmas. `runMigrations(db)` ya está exportada (C1).
  - **Tareas:**
    - En `validateDatabaseCopy`, aplicar `runMigrations` sobre la copia temporal. Comparar después sus tablas y columnas (`PRAGMA table_info`) con una BD en memoria migrada desde cero, y exigir que `PRAGMA foreign_key_check` venga vacío. Si algo falla, lanzar `ValidationError` sin tocar la BD.
    - Para N2 y N4, ver más abajo.
  - **Verificación:** `npm test` con casos nuevos en `restore.test.mjs`:
    - Una BD v1 con `products.cost_price` ya existente se rechaza.
    - Una BD v2 sin la columna `sale_price` se rechaza.
    - Una BD con filas huérfanas en `sale_items` se rechaza.
    - En los tres casos la BD sigue abierta con los mismos datos.
    - Una copia v1 legítima se restaura y queda en v2.
    - `npx eslint` sobre el perímetro sin problemas.

#### Baja

**N2. Si falla la reapertura tras un error de restauración, la app queda sin BD y sin aviso.**

- **Dónde:** `backend/backup/backupService.js:367-374`, `electron/ipc/backupHandlers.js:87-94`.
- **Descripción:** si el `rename` (u otro paso posterior al cierre) falla y además `initDatabase(databasePath)` falla, el error solo se escribe en la consola. El handler devuelve el error original y la app sigue abierta con la BD cerrada.
- **Escenario de fallo:** en Windows, un antivirus o un visor de SQLite bloquea `consultorio.db` justo durante la restauración. El `rename` falla con `EPERM` y la reapertura falla por el mismo bloqueo. La doctora ve «Ocurrió un error inesperado» y, desde entonces, cada pantalla muestra el mismo mensaje (`getDatabase()` lanza «no está inicializada») hasta que cierra la app. No se le dice que reinicie ni que sus datos están intactos.
- **Bloque propuesto:** dentro del bloque 17. Si la reapertura falla, lanzar un `ValidationError` con un mensaje claro («No se pudo reabrir la base de datos; la aplicación se reiniciará. Tus datos no se modificaron.») y que el handler programe `scheduleRelaunch()` también en ese caso. Prueba: simular el fallo del `rename` y el de la reapertura (inyectando la ruta o con un archivo bloqueado) y comprobar el mensaje y el estado.

**N3. El aviso tras restaurar muestra «[object Object]» en lugar del nombre del backup de seguridad.**

- **Dónde:** `src/hooks/useBackup.js:62` y `:85`.
- **Descripción:** `safetyBackup` es el objeto `{ fileName, path, createdAt }` que devuelve `createManualBackup` (`backupService.js:351`, `364`; C5), pero el hook lo interpola entero en el texto.
- **Escenario de fallo:** la doctora restaura una copia y lee «Se creó una copia de seguridad previa: [object Object]». No sabe qué archivo debe elegir si quiere deshacer la restauración, que es justo para lo que sirve ese aviso.
- **Bloque propuesto — 18. Mensajes de UI pendientes (N3, N6)**
  - **Archivos:** `src/hooks/useBackup.js`, `src/hooks/useSalesReports.js`.
  - **Agente:** OpenCode.
  - **Usa:** C5 y C7 sin modificarlos.
  - **Tareas:**
    - Usar `result.data.safetyBackup.fileName` en los dos mensajes.
    - Ver N6.
  - **Verificación:**
    - `npx eslint` sobre el perímetro sin problemas; `npm run build`.
    - Prueba manual con `npm run start`: al restaurar, el aviso muestra `backup_YYYY-MM-DD_HHMMSS.db`.
    - Con `Desde` posterior a `Hasta`, las tarjetas del resumen quedan en cero o se ocultan, en vez de mostrar el rango anterior.

**N4. Las operaciones de backup no se serializan entre sí.**

- **Dónde:** `backend/backup/backupService.js:70-77`, `150-160`, `196`, `328-332`, `398-415`.
- **Descripción:** el candado `restoreInProgress` solo impide dos restauraciones a la vez. `createManualBackup` y `exportDatabaseCopy` pueden correr mientras hay una restauración, y la restauración cierra la BD (`:354`) aunque haya un `db.backup` en curso. Además, `buildUniqueFileName` comprueba el nombre de forma síncrona, pero el archivo se crea después de un `await` (dentro de `db.backup`). Dos backups en el mismo segundo pueden elegir el mismo nombre.
- **Escenario de fallo:** con una BD grande, el backup automático del arranque (`main.js:159`) sigue copiando y la doctora restaura una copia en ese mismo segundo. El backup de seguridad elige el mismo `backup_…db` que el automático, así que los dos escriben el mismo archivo y `safetyBackup.fileName` no identifica una copia propia. Después, `closeDatabase()` aborta el backup automático. better-sqlite3 borra el archivo parcial solo si era nuevo. La UI bloquea los botones con `busy`, así que el riesgo real se limita al backup automático.
- **Bloque propuesto:** dentro del bloque 17. Una cola única (una promesa encadenada) para `createManualBackup`, `exportDatabaseCopy` y `restoreFromPath`, y reservar el nombre creando el archivo con `openSync(path, 'wx')` antes de `db.backup`. Prueba: dos `createManualBackup()` lanzados a la vez generan dos archivos distintos, y una restauración espera a que termine un backup en curso.

**N5. Sin tope superior para cantidades y montos.**

- **Dónde:** `inventoryService.js:39-71`, `salesService.js:46-60`. `toInteger` acepta hasta `Number.MAX_SAFE_INTEGER` (`validation.js:27`).
- **Descripción:** C2 deja el rango a cada servicio, y los servicios solo comprueban `≥ 0` o `> 0`. Los productos `unit_price * quantity` y sus `SUM` se calculan en SQLite con enteros de 64 bits y se leen en JS como `number` (53 bits).
- **Escenario de fallo:** por un error de tecleo se guarda un precio de `999999999999999` y luego se vende una línea de 10 000 unidades. `SUM(unit_price * quantity)` pasa de 2^63, y `salesRepository.getSummary` (`salesRepository.js:100-115`) lanza `integer overflow`. A partir de entonces el Dashboard y los Reportes muestran «Ocurrió un error inesperado» hasta que se anula esa venta. Con valores menores pero mayores que 2^53, los totales se muestran redondeados sin aviso.
- **Bloque propuesto — 19. Topes de cantidades y montos (N5)**
  - **Archivos:** `backend/modules/inventory/inventoryService.js`, `backend/modules/sales/salesService.js`, `test/inventory.test.mjs`, `test/sales.test.mjs`.
  - **Agente:** Antigravity · Neon · medio.
  - **Usa:** C2 sin modificarlo.
  - **Tareas:** definir topes (propuesta: cantidades ≤ 1 000 000 y montos ≤ 1 000 000 000, a confirmar con la doctora) y aplicarlos después de `toInteger`, también al stock resultante de una entrada.
  - **Verificación:**
    - `npm test`: se rechazan el tope + 1 en cantidad, precio, costo y una entrada que haría pasar el stock del tope, sin cambios en la BD.
    - `npx eslint` sobre el perímetro sin problemas.

**N6. Con un rango de fechas inválido, el resumen de ventas sigue mostrando el rango anterior.**

- **Dónde:** `src/hooks/useSalesReports.js:26-36`, `50-56`.
- **Descripción:** si `getSummary` o `getTopProducts` fallan, el hook conserva `summary` y `topProducts` del último rango válido. Ya figura como pendiente menor en el cierre de la Ola 3 de `ROADMAP.md`.
- **Escenario de fallo:** la doctora pone `Desde` = 2026-12-20 y `Hasta` = 2026-12-01. Ve el error, pero las tarjetas muestran los ingresos del rango anterior como si fueran del nuevo.
- **Bloque propuesto:** dentro del bloque 18. Ante un error, volver a `emptySummary` y `[]` (o no mostrar las tarjetas mientras haya `error`) en la carga inicial y en `refresh`.

**N7. Quedan funciones sin consumidor en la app y un orden no estable en el dashboard.**

- **Dónde:**
  - `inventoryService.getMovementHistory` (`inventoryService.js:230-232`), `salesService.getAllSales` (`salesService.js:229-231`), `movementRepository.findAll` (`movementRepository.js:14-16`) y `salesRepository.findAll` (`salesRepository.js:19-32`). Solo las usan las pruebas.
  - `movementRepository.findRecent` (`movementRepository.js:26-30`) ordena solo por `created_at`.
- **Descripción:** deuda que dejó el bloque 13 porque los tests no estaban en su perímetro. `findAll` de movimientos y ventas no tiene desempate por `id`, y tampoco `findRecent`.
- **Escenario de fallo:** una venta de 2 líneas crea dos salidas con el mismo `created_at` (misma transacción, mismo milisegundo). En «Últimos movimientos» del Dashboard su orden puede cambiar entre recargas. Un bloque futuro podría volver a usar `getAllSales()` sin paginación y reintroducir #13.
- **Bloque propuesto — 20. Limpieza de API sin consumidor (N7)**
  - **Archivos:** `backend/modules/inventory/inventoryService.js`, `backend/modules/inventory/movementRepository.js`, `backend/modules/sales/salesService.js`, `backend/modules/sales/salesRepository.js`, `test/inventory.test.mjs`, `test/sales.test.mjs`, `test/pagination.test.mjs`.
  - **Agente:** Antigravity · Neon · medio. Va en la ola siguiente al bloque 19 porque comparte archivos con él.
  - **Usa:** C3 y C6. `findRecent` conserva su firma.
  - **Tareas:**
    - Pasar las pruebas a `getMovementHistoryPage`/`getSalesPage`.
    - Borrar `getMovementHistory`, `getAllSales` y los dos `findAll`.
    - Añadir `, movements.id DESC` a `findRecent` y `findByProductId`.
  - **Verificación:**
    - `grep -rn "getMovementHistory\b\|getAllSales\|findAll()" backend test` solo devuelve `productRepository.findAll`.
    - `npm test`.
    - `npx eslint` sobre el perímetro sin problemas.

**N8. Los handlers IPC no validan el remitente (defensa en profundidad).**

- **Dónde:** `electron/ipc/ipcResult.js:5-18` y todos los `ipcMain.handle`.
- **Descripción:** ningún handler comprueba `event.senderFrame.url`, como recomienda la guía de seguridad de Electron. Hoy el riesgo es bajo:
  - La navegación fuera de la app está bloqueada (`main.js:88-92`).
  - `window.open` se deniega (`main.js:76-81`).
  - La CSP no permite scripts externos (`src/index.html:8-9`).
  - No se usan `<webview>` ni `<iframe>`.
- **Escenario de fallo:** si en el futuro se añade un `iframe` o una vista con contenido remoto (por ejemplo, una ayuda en línea), ese contenido podría llamar a `backup:restore` o `sales:cancel` con el preload expuesto.
- **Bloque propuesto — 21. Validación del remitente IPC (N8)**, opcional. Puede ir en la misma ola que el 20, o en otra ola posterior al 17, con el que comparte `backupHandlers.js`.
  - **Archivos:** `electron/ipc/ipcResult.js`, `electron/ipc/backupHandlers.js`, `electron/ipc/systemHandlers.js`.
  - **Agente:** Claude Code · Sonnet · bajo.
  - **Tareas:** en `handleResult` (y en `handleWithWindow`), rechazar las llamadas cuyo `event.senderFrame` no sea el frame principal de la app (mismo criterio que `isAppUrl` en `main.js`).
  - **Verificación:**
    - `npm run build` y `npm run start`: todas las vistas funcionan.
    - `npx eslint` sobre el perímetro sin problemas.

### 5.4 Verificaciones manuales todavía pendientes

No son hallazgos de código. Quedan para el «Cierre» de `ROADMAP.md`:

- «Restaurar desde archivo…» y «Guardar copia en otro disco…» con los diálogos nativos (pendiente de la Ola 5).
- Recorrido de `MANUAL_USUARIO.md` en la GUI con `npm run start` (pendiente de la Ola 6).
- `npm run build:win`, instalación, reinstalación encima e instancia única en Windows.

## 6. Cierre en la versión v0.1.0

Fecha: 2026-12-23. Tag `v0.1.0` sobre `main` en `e8a4d53`.

### 6.1 Hallazgos de la auditoría final (§5.3)

| Hallazgo | Bloque de `ROADMAP.md` | Estado |
|---|---|---|
| N1. La restauración solo validaba los nombres de tabla | 17 | Resuelto: la copia se migra y su esquema se compara con una BD de referencia, junto con `foreign_key_check`. |
| N2. Fallo al reabrir la BD original | 17 | Resuelto: `ValidationError` claro y reinicio programado. |
| N3. Nombre del backup de seguridad en el aviso | 18 | Resuelto y comprobado en la app instalada. |
| N4. Backups y restauraciones simultáneos | 17 | Resuelto: cola única y nombre reservado con `openSync(..., 'wx')`. |
| N5. Sin topes de cantidades ni montos | 19 | Resuelto: cantidades ≤ 1 000 000 y montos ≤ 1 000 000 000. |
| N6. Resumen de ventas obsoleto tras un error | 18 | Resuelto y comprobado en la app instalada. |
| N7. API sin consumidor | 20 | Resuelto: `getMovementHistory`, `getAllSales` y los dos `findAll` se borraron. El orden de los movimientos ahora es estable. |
| N8. Sin validación del remitente IPC | 21 | Resuelto: `handleResult` y `system:ping` rechazan las llamadas que no vienen del frame principal de la app. |

Los hallazgos de las secciones 1–4 se resolvieron en las Olas 0–6 (ver `ROADMAP.md`).

### 6.2 Verificaciones manuales (§5.4)

- `npm run build:win`, instalación, reinstalación encima, restauración e instancia única: comprobados el 2026-12-22 con el instalador y CDP.
- Diálogos nativos («Restaurar desde archivo…» y «Guardar copia en otro disco…») y recorrido de `MANUAL_USUARIO.md` en la GUI: hechos a mano por el usuario el 2026-12-23.

### 6.3 Estado del código en v0.1.0

- 131 pruebas pasan, `npx eslint .` da 0 problemas y `npm run build` y `npm run build:win` son correctos.
- El rediseño visual C'MINE posterior a la auditoría solo cambia la UI. No toca IPC, preload, servicios ni backend, así que no cambia nada de lo auditado en §5.1 y §5.2.
- Fuera de alcance (igual que en `ROADMAP.md`): exportar reportes, la tabla `users`, firma digital del instalador y actualizaciones automáticas.
