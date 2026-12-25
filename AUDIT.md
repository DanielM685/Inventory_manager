# AUDIT.md — Auditoría técnica (2026-12-15, actualizada en la auditoría final del 2026-12-21)

> **Estado: CERRADA en la versión v0.1.0** (tag `v0.1.0`, 2026-12-23). Todos los hallazgos están resueltos y las verificaciones manuales de §5.4 están hechas. El resumen está en la [sección 6](#6-cierre-en-la-versión-v010).
>
> **v0.2.0:** la auditoría final del 2026-12-25 está en la [sección 7](#7-auditoría-final-de-la-v020).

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

## 7. Auditoría final de la v0.2.0

Fecha: 2026-12-25. Bloque 18 de `ROADMAP.md`, sobre `v0.1.0..57c2fcb`. Los números de línea son los de `57c2fcb`.

> **Estado tras la Ola 8 (2026-12-25):** V1, V2, V3, V4, V5 y V7 están corregidos (bloques 20, 21 y 22 de `ROADMAP.md`, que agrupan los propuestos aquí). V6 se aplaza a otra versión. El texto siguiente describe el código auditado, antes de esas correcciones.

**Resultado: ningún hallazgo bloquea la entrega.** No hay hallazgos de gravedad Alta, hay 2 de gravedad Media y 5 de gravedad Baja. `npm test`: 241 de 241 pruebas pasan. `npx eslint .`: 0 problemas. `npm run build`: correcto.

«Sonda» es un script propio, fuera del repositorio, que ejecuta el código real sobre BD sintéticas. «App» es la aplicación compilada (`npm run start`) con `seed:dev` y un perfil temporal.

### 7.1 Preguntas del bloque 18

| # | Respuesta | Evidencia | Cómo se comprobó |
|---|---|---|---|
| 1. ¿Puede perderse algún dato de una BD v2 al actualizar? | **No.** Si falla la copia, no se migra. Si falla la migración o el proceso muere dentro de ella, la BD sigue en v2 con las mismas filas, y el arranque siguiente la actualiza. Aparte, una copia de seguridad de la lista sí puede perderse al restaurarla: ver V1. | `electron/main.js:149-173`; `backend/backup/backupService.js:230-275`; `backend/database/database.js:186-192` | Sondas: proceso terminado a la fuerza con todo el SQL v3 ejecutado y sin confirmar; proceso terminado a mitad de la copia de una BD de 123 MB; carpeta de copias inutilizable; migración que falla. Pruebas: `migration-v3.test.mjs` |
| 2. ¿Hay algún camino que migre sin copia previa? | **En el arranque, no**, tampoco en arranques repetidos tras un fallo (cada uno crea otra copia: ver V4). **Al restaurar** un respaldo v2 se migra una copia temporal y el original no se modifica. La excepción es la copia más antigua de una lista de 30: la rotación la borra (V1). | `main.js:150-176`; `backupService.js:529-547` | Sondas: 4 arranques fallidos seguidos; restaurar un v2 de la lista. Desde archivo: lectura y `restore.test.mjs` |
| 3. ¿Queda algún `JOIN` que multiplique el precio? | **No.** El costo de cada procedimiento sale de subconsultas y `price` se suma una sola vez. El único `JOIN` de `procedures` con `procedure_items` en los reportes no usa `price`. En ventas el precio es de la línea, así que unir `sales` con `sale_items` no lo duplica. | `proceduresRepository.js:10-28`, `125-140`, `161-212`; `salesRepository.js:19-33`, `87-141`; `movementOriginRepository.js:15-32` | Sonda: 600 registros aleatorios comparados con la suma de cada fila y línea |
| 4. ¿Pueden desalinearse stock, movimientos y procedimientos? | **No.** Registrar y anular corren en una transacción. Una línea repetida se rechaza en procedimientos y se descuenta bien en ventas. La segunda anulación se rechaza. Un producto con movimientos o en un frecuente no se borra. Quedan dos casos menores que no descuadran el historial: V5 (unidad de un producto en un frecuente) y V6 (stock por encima del tope). | `proceduresService.js:52-110`, `116-140`; `templatesService.js:42-69`; `salesService.js:140-201`, `212-243`; `inventoryService.js:190-197`, `221-246` | Sondas: errores de SQLite inyectados al guardar el frecuente y al borrar movimientos (contenido de las tablas idéntico después); doble anulación; 300 procedimientos y 300 ventas con 150 anulaciones (0 productos descuadrados, 0 movimientos huérfanos) |
| 5. ¿Expone `preload.js` solo funciones explícitas y valida el backend todo lo que llega? | **Preload: sí**, 35 funciones con canal fijo, sin `invoke` genérico. **Validación: en `procedures` y `reports`, sí. En `inventory` y `sales`, parcial:** ningún dato inválido de los probados descuadra la BD, pero hay textos sin límite y tipos que terminan en el error genérico (V6). | `electron/preload.js:6-63`, `67`; `electron/ipc/ipcResult.js:31-66`; `backend/shared/normalize.js`; `inventoryService.js:55-61`, `108-114`, `146`, `201` | App: enumeración de `window.api` y ausencia de `require` y `process`. Sonda: más de 80 entradas inválidas |
| 6. ¿Coinciden los totales entre Dashboard, Reportes e historiales? | **Sí**, con anulados, cortesías, costos faltantes, cambios posteriores de costo y límites de fecha. Las 23:30 en Bogotá cuentan como ese día. Dos matices: con la app abierta de un día para otro, el formulario y el Dashboard conservan el día anterior (V2), y las tablas de Reportes muestran como máximo 10 filas (V3). | `reportsService.js:11-31`; `src/hooks/useDashboard.js:22-28`, `61-66`; `normalize.js:17-22`; `src/utils/date.js` | Sonda: 5 rangos, 13 comparaciones en cada uno, 0 diferencias. App: Dashboard y Reportes dan la misma ganancia total |
| 7. ¿Se muestra la aclaración en todos los totales de ganancia? | **Sí**, donde la piden la spec §5.2, §8.2, §8.5 y §8.7: ganancia estimada, resumen de Reportes y Dashboard. El desglose y las tablas por procedimiento o producto no la repiten; están en la misma vista que el resumen. | `src/components/ProcedureForm.jsx:259-267`; `src/components/ReportSummary.jsx:80-82`; `src/pages/Dashboard.jsx:53-56` | Lectura y app (Dashboard y Reportes) |
| 8. ¿Hay ejemplos o datos de prueba en producción o en el paquete? | **No.** La migración no inserta filas y los ejemplos solo están en `scripts/` y `test/`. `app.asar` contiene `out/`, `resources/icon.png`, `package.json` y las dependencias de producción. | `database.js:102-157`; `electron-builder.yml:5-33` | `electron-builder --dir` con salida en una carpeta temporal y listado de `app.asar`; búsqueda en `src`, `backend`, `electron` y `out` |
| 9. ¿Se cumplen C8–C16 y siguen en vigor C1–C7? | **Sí.** | Tabla de §7.2 | Lectura, pruebas y sondas |
| 10. ¿Dice la guía de rollback algo que el código no haga? | **No.** El código de v0.1.0 rechaza la BD v3, arranca vacío al apartar `database`, lista los `backup_…` de v0.2.0 pero los rechaza, y restaura `premigracion_v2_…` con las mismas filas. El manual no trae los pasos: remite a ayuda técnica. Fuera de la guía, una frase del manual sobre la copia previa no es exacta tras un fallo (V4). | `README.md:166-179`; `MANUAL_USUARIO.md:421`, `462` | Sonda con el `backend/` del tag `v0.1.0`. El diálogo y el instalador no se probaron (§7.4) |

### 7.2 Contratos C1–C16

| Contrato | Estado | Evidencia |
|---|---|---|
| C1 — Inicialización | ✅ En vigor | `backend/` no importa `electron`. `initDatabase` cierra y relanza si falla (`database.js:202-225`). Rutas sin cambios (`main.js:21-33`) |
| C2 — Validación | ✅ En vigor | `backend/shared/validation.js` no cambia desde v0.1.0 |
| C3 — Dashboard | ✅ En vigor | `dashboardService.js:13-20`: misma forma y ventana de 7 días |
| C4 — Backups | ✅ En vigor | Patrón y retención de 30 sin cambios (`backupService.js:36-37`, `162-171`). `premigracion_…` queda fuera del patrón |
| C5 — Restauración | ✅ En vigor | Mismos métodos (`preload.js:31-38`) y solo se acepta un nombre (`backupHandlers.js`). La BD actual no cambia si algo falla; la copia elegida sí puede perderse (V1) |
| C6 — Paginación | ✅ En vigor | `normalize.js:24-42`; aplicada a procedimientos (`proceduresService.js:142-147`) con el orden del contrato (`proceduresRepository.js:64-72`) |
| C7 — Hooks | ✅ En vigor | Los 8 hooks de datos usan `let active` con limpieza. `useProducts` conserva su forma |
| C8 — Esquema v3 | ✅ Cumple | El SQL de `database.js:102-157` es igual al de la spec §4 (comparado por script). Las migraciones 1 y 2 no cambian |
| C9 — Copia previa | ✅ Cumple | `backupService.js:230-307`; orden en `main.js:150-176`; dos diálogos distintos (`main.js:157-170`) |
| C10 — Productos | ✅ Cumple | `inventoryService.js:16`, `86-102`, `124-246`; `movementRepository.js:8-12`; `dashboardService.js:22-30` |
| C11 — Procedimientos | ✅ Cumple | `proceduresService.js:46-180`; métricas de lista fija (`proceduresRepository.js:144-158`) |
| C12 — Frecuentes | ✅ Cumple | `templatesService.js:108-176`; invariante de nombres en `proceduresRepository.js:102-109` |
| C13 — Reportes combinados | ✅ Cumple | `reportsService.js:11-31`; `missing_cost_count` en `salesRepository.js:87-102` |
| C14 — Origen | ✅ Cumple | Una consulta por página (`reportsService.js:34-53`, `movementOriginRepository.js:9-34`) |
| C15 — IPC y servicios | ✅ Cumple | `preload.js:46-62`; `handleResult` en todos los canales nuevos; solo `src/services/` usa `window.api`; `sales:getSummary` ya no existe |
| C16 — Utilidades y UI | ✅ Cumple | Las dos `nameKey` solo difieren en un comentario; `src/utils/supplyLines.js`, `src/components/SupplyLines.jsx`, `useProcedureTemplates.js` |

### 7.3 Hallazgos

Cada arreglo está redactado como un bloque para el roadmap. V1 y V4 van juntos porque comparten `backupService.js`. V2 es independiente. Los bloques que comparten algún archivo lo indican.

#### Alta

Ninguno.

#### Media

**V1. Restaurar la copia más antigua de una lista llena la borra, incluso si la restauración falla.** Reproducido. No bloquea la entrega. Ya existía en v0.1.0.

- **Dónde:** `backend/backup/backupService.js:536` (copia de seguridad previa), `:198` y `:162-171` (rotación), `:546-547` (reemplazo).
- **Pasos:** con 30 copias en la lista, pulsar «Restaurar» en la más antigua. La copia de seguridad previa es la número 31, y la rotación borra la más antigua, que es la elegida, antes de reemplazar la BD.
- **Resultado observado:**
  - Si todo va bien, los datos se restauran, pero el archivo elegido desaparece. Si era un respaldo v2, solo queda su contenido ya migrado a v3.
  - Si el reemplazo falla (en la sonda, otro proceso tenía abierta la BD: `EBUSY`), la BD actual queda intacta, pero **la copia elegida ya no existe y tampoco se restauró**.
- **Efecto para la doctora:** ve «Ocurrió un error inesperado. Intenta nuevamente.» y la copia que quería recuperar se perdió. Exige que coincidan una lista llena, la copia más antigua y un fallo, por ejemplo por un antivirus. Contradice la spec §6.3: «El archivo original no se modifica».
- **Bloque propuesto — 20. Copias que no se pierden ni se acumulan (V1 y V4)**
  - **Archivos:** `backend/backup/backupService.js`, `test/restore.test.mjs`, `test/migration-v3.test.mjs`, `MANUAL_USUARIO.md`.
  - **Usa:** C4, C5 y C9 sin cambiar sus firmas.
  - **Tareas:** durante una restauración, no rotar hasta haber reemplazado la BD, y excluir de esa rotación el archivo elegido. Para V4, ver más abajo.
  - **Pruebas:** con 30 copias, restaurar la más antigua la conserva, tanto si termina bien como si falla el reemplazo. La siguiente copia normal vuelve a dejar 30.

**V2. Con la app abierta de un día para otro, el primer registro se guarda con la fecha de ayer.** Reproducido en la app, simulando el cambio de día en la ventana. No bloquea la entrega. En ventas ya existía en v0.1.0; en procedimientos es nuevo.

- **Dónde:** `src/components/ProcedureForm.jsx:41`, `src/components/SaleForm.jsx:37` y `src/hooks/useDashboard.js:21-28`, `86-98`.
- **Pasos:** dejar abierta la vista «Procedimientos» al terminar el día. A la mañana siguiente, registrar un procedimiento sin tocar la fecha.
- **Resultado observado:** el campo seguía en `2026-12-24` y el procedimiento se guardó con esa fecha el 2026-12-25. «Ingreso de hoy» no lo incluyó. Después de guardar, el campo pasó al día correcto, así que solo afecta al primer registro. El Dashboard tampoco se actualiza: «Ingreso de hoy» conservó la cifra del día en que se abrió hasta cambiar de pestaña.
- **Efecto para la doctora:** ingresos asignados al día anterior, sin aviso. La fecha está a la vista, pero no se puede corregir sin anular y volver a registrar. El manual (línea 40) dice que se puede dejar la app abierta todo el día.
- **Bloque propuesto — 21. Fecha de hoy al cambiar el día (V2)**
  - **Archivos:** `src/hooks/useToday.js` (nuevo), `src/components/ProcedureForm.jsx`, `src/components/SaleForm.jsx`, `src/hooks/useDashboard.js`.
  - **Usa:** C7.
  - **Tareas:** detectar el cambio de día al recuperar el foco y con un temporizador. Si la doctora no ha tocado la fecha, pasarla a hoy; si la cambió, respetarla. Recargar el Dashboard al cambiar el día.
  - **Pruebas:** en la app, con el reloj de la ventana simulado: la fecha sin tocar pasa a hoy, la elegida a mano se conserva y «Ingreso de hoy» se actualiza.

#### Baja

**V3. Las tablas de Reportes muestran 10 filas como máximo y no lo dicen.** Reproducido en el servicio; el efecto en la pantalla, solo por lectura. No bloquea.

- **Dónde:** `src/hooks/useReports.js:104-115` (no envía `limit`), `backend/shared/normalize.js:5`, `backend/modules/sales/salesService.js:16`, `src/components/ReportRankings.jsx:54-61`, `135-142`, `203-210`.
- **Entrada:** 12 nombres de procedimiento y 14 insumos usados en el periodo.
- **Resultado observado:** 10 de 12 procedimientos y 10 de 14 insumos, sin ningún aviso.
- **Efecto para la doctora:** puede creer que un procedimiento o un insumo no quedó registrado, o sumar la columna y no llegar al total del resumen. Los totales de arriba sí son correctos.
- **Bloque propuesto — 22. Tablas de Reportes completas (V3)**
  - **Archivos:** `src/hooks/useReports.js`, `src/components/ReportRankings.jsx`.
  - **Tareas:** pedir `limit: 100`, que C11 ya admite, e indicar «Se muestran los primeros 100» cuando se llegue a ese número.
  - **Pruebas:** en la app, con 12 nombres aparecen las 12 filas y su suma coincide con el desglose.

**V4. Cada arranque con una migración que falla deja otra copia previa, y una copia interrumpida deja restos.** Reproducido. No bloquea.

- **Dónde:** `backend/backup/backupService.js:245-260`, `MANUAL_USUARIO.md:421`.
- **Pasos:** (a) una BD v2 cuya migración falla siempre (en la sonda, ya tenía una tabla `procedures`) y abrir la app 4 veces; (b) cerrar el proceso a la fuerza durante la copia.
- **Resultado observado:** (a) 4 archivos `premigracion_v2_*.db`, y la BD intacta en v2. (b) Queda un `premigracion_v2_*.db` incompleto con su `-journal`. El arranque siguiente crea otra copia correcta y actualiza bien. Al intentar restaurar la incompleta, la app la rechaza sin tocar los datos.
- **Efecto para la doctora:** ninguna pérdida. Si el fallo es por falta de espacio, cada intento ocupa más. En un rollback puede haber varias copias y no se sabe cuál elegir. El manual dice que al volver a abrir «no se crea otra copia previa», lo que no se cumple si la actualización falló.
- **Arreglo propuesto:** dentro del bloque 20. Copiar primero a un nombre temporal y renombrar solo después de verificar. Borrar los temporales de intentos anteriores. No borrar copias ya verificadas. Precisar la frase del manual e indicar que, si hay varias, se elija la más reciente.
- **Pruebas:** una copia interrumpida no deja ningún `premigracion_*.db` visible, y el arranque siguiente limpia el temporal.

**V5. Se puede cambiar la unidad de un producto que está en un procedimiento frecuente.** Reproducido. No bloquea.

- **Dónde:** `backend/modules/inventory/inventoryService.js:190-197`.
- **Pasos:** crear un producto por `unidad` con cantidad 0, añadirlo a un frecuente con cantidad 2 y cambiar su unidad a `mL`.
- **Resultado observado:** el cambio se acepta y el frecuente pasa de «2» a «2 mL» sin aviso.
- **Efecto para la doctora:** la próxima vez que use el frecuente se cargan 2 mL en lugar de 2 frascos, así que el stock y el costo quedan mal si no lo nota. Exige un producto sin existencias ni movimientos, por eso es poco probable. La regla de la spec §3.2 no contempla los frecuentes: el código la cumple, pero la regla tiene este hueco.
- **Bloque propuesto — 23. Unidad y frecuentes (V5)**
  - **Archivos:** `src/components/ProductForm.jsx`; antes, la spec §3.2 (la cambia el coordinador).
  - **Tareas:** al cambiar la unidad de un producto existente, avisar: «Si este producto está en un procedimiento frecuente, revisa allí la cantidad.» Bloquearlo en el servicio exigiría que `inventory` conociera `procedures`, y eso lo prohíbe la spec §7.1.
  - **Pruebas:** en la app, el aviso aparece al cambiar la unidad y no aparece al crear un producto.

**V6. `inventory` y `sales` validan menos que `procedures`.** Reproducido. No bloquea.

- **Dónde:** `backend/modules/inventory/inventoryService.js:55-61`, `108-119`, `124-133`, `146`, `201`, `221-222`; `backend/modules/sales/salesService.js:149`, `212-219`, `254-256`; `:228` y `backend/modules/procedures/proceduresService.js:127` (tope al anular).
- **Entradas y resultados observados:**
  - Un nombre o una categoría de 5 MB se guardan. El formulario tampoco limita el largo.
  - Nombre o categoría numéricos, un payload ausente o un id de tipo `true` o `{}` terminan en una excepción interna, que `handleResult` convierte en «Ocurrió un error inesperado». Lo mismo ocurre al buscar un texto de 60 KB. No se guarda nada.
  - Con el stock en el tope de 1.000.000, anular un registro anterior lo deja en 2.000.000. Después el producto se puede editar y gastar, pero no admite entradas hasta volver a bajar del tope.
- **Efecto para la doctora:** casi nulo en uso normal. Pegar por error un texto enorme en el nombre haría ilegible la tabla hasta corregirlo.
- **Bloque propuesto — 24. Validación pareja en inventario y ventas (V6)**
  - **Archivos:** `backend/modules/inventory/inventoryService.js`, `backend/modules/sales/salesService.js`, `src/components/ProductForm.jsx`, `test/inventory.test.mjs`, `test/sales.test.mjs`. Comparte `ProductForm.jsx` con el bloque 23, así que van en olas distintas.
  - **Tareas:** exigir texto y limitar el largo del nombre (propuesta: 120), la categoría (60) y la búsqueda; pasar los ids por `toInteger`. Conservar el comportamiento al anular: rechazar una anulación por el tope sería peor.
  - **Pruebas:** cada entrada de la lista da un `ValidationError` y no cambia la BD.

**V7. «Productos vendidos» muestra la cantidad sin unidad.** Solo por lectura. No bloquea.

- **Dónde:** `src/components/ReportRankings.jsx:254`; `backend/modules/sales/salesRepository.js:119-140` no devuelve `product_unit`.
- **Entrada:** vender 30 mL de un producto en `mL`.
- **Resultado:** la fila dice «30», igual que un producto por unidades. El detalle de la venta sí dice «30 mL».
- **Efecto para la doctora:** puede leer 30 frascos donde hay 30 mL. Solo afecta a productos en mL que también se venden sueltos.
- **Bloque propuesto — 25. Unidad en «Productos vendidos» (V7)**
  - **Archivos:** `backend/modules/sales/salesRepository.js`, `src/components/ReportRankings.jsx`, `test/sales.test.mjs`. Comparte `ReportRankings.jsx` con el bloque 22 y `sales.test.mjs` con el 24: deben ir en olas distintas.
  - **Tareas:** añadir `product_unit` al resultado y mostrarlo con `formatQuantity`.
  - **Pruebas:** `getTopProducts` devuelve la unidad de cada producto.

#### Decisiones aceptadas que conviene recordar

No son hallazgos y ninguna parece peligrosa.

- «Productos vendidos» permite ordenar por cantidad, lo que mezcla mL con unidades. La spec §8.5 lo evita en los insumos, pero aquí mantiene la tabla de v0.1.0.
- `nameKey` ignora espacios, tildes y la virgulilla de la ñ (spec §5.4). Dos nombres que solo se diferencien en eso, como «Dosis 1 10» y «Dosis 11 0», son el mismo procedimiento.

### 7.4 Sin comprobar: queda para el Cierre

- Instalador, reinstalación encima e instancia única en Windows. Aquí solo se empaquetó sin instalar (`--dir`).
- Los diálogos nativos de error del arranque (copia previa fallida y BD dañada) y los de «Restaurar desde archivo…» y «Guardar copia en otro disco…». Se comprobaron la lógica y los textos por lectura, no las ventanas.
- El reinicio automático de la app después de restaurar.
- El rollback con el instalador de v0.1.0: según `ROADMAP.md` no se ensaya. Se probó con su código de `backend/`.
- Disco lleno y corte de luz reales. Se simularon con una carpeta inutilizable y con procesos terminados a la fuerza; un corte de luz puede perder además lo que el sistema no haya escrito en el disco.
- El recorrido completo de `MANUAL_USUARIO.md` en la app instalada.
