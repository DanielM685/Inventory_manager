# Inventario Consultorio

Aplicación de escritorio para la gestión de inventario de un consultorio médico pequeño. Permite crear y editar productos (por unidad o por mL), registrar entradas y salidas de stock, registrar procedimientos y ventas de productos, administrar procedimientos frecuentes, ver un dashboard y reportes del periodo, y crear o restaurar copias de seguridad locales — todo sin conexión a internet ni servidores externos.

Este README resume lo necesario para desarrollar, compilar y distribuir la aplicación. Para instrucciones de uso dirigidas a la doctora, ver [MANUAL_USUARIO.md](./MANUAL_USUARIO.md).

> El código de esta rama corresponde a la versión de trabajo **0.2.0** (procedimientos, reportes y copia previa a la actualización). El `package.json` mantiene todavía la versión `0.1.0` hasta el cierre de la versión; el instalador de 0.2.0 aún no se ha publicado.

---

## 1. Tecnologías

| Capa                        | Tecnología                               |
| --------------------------- | ---------------------------------------- |
| Shell de escritorio         | Electron 39                              |
| Integración Electron + Vite | electron-vite 5 (Vite 7)                 |
| Interfaz (Renderer)         | React 19                                 |
| Estilos                     | Tailwind CSS 3 (PostCSS + autoprefixer)  |
| Base de datos               | SQLite con `better-sqlite3` 13 (sin ORM) |
| Empaquetado/instalador      | electron-builder 26 (NSIS, Windows)      |
| Lint / formato              | ESLint 9 + Prettier 3                    |
| Pruebas                     | `node:test` con el Node de Electron      |

No se usa ninguna librería de routing (React Router): la navegación entre pantallas es un `useState` simple (ver `src/navigation/`). La identidad visual C'MINE (tokens en `tailwind.config.js` y fuente Kumbh Sans incluida en `src/assets/fonts/`) se aplica con clases de Tailwind.

---

## 2. Arquitectura

La aplicación separa estrictamente el **Main Process** (Node.js, acceso a datos) del **Renderer Process** (React, sin acceso a Node ni a SQLite), comunicados únicamente por IPC a través de un `preload.js` con `contextBridge`:

```
React (Renderer)
   ↓  window.api.* (expuesto por preload.js vía contextBridge)
preload.js  ── frontera de seguridad: contextIsolation + sandbox activados ──
   ↓  ipcRenderer.invoke(...)
electron/ipc/**/*Handlers.js   (Main Process, ipcMain.handle)
   ↓
backend/modules/<dominio>/*Service.js   (lógica de negocio, validaciones, transacciones)
   ↓
backend/modules/<dominio>/*Repository.js   (SQL puro, sin reglas de negocio)
   ↓
SQLite (better-sqlite3)
```

Puntos clave:

- **`src/services/*.js`** son adaptadores puros hacia `window.api` — no contienen lógica de negocio.
- **`backend/modules/<dominio>/`**: cada dominio de negocio agrupa sus repositories y services. Hoy existen:
  - `inventory`: productos, movimientos y dashboard (`productRepository`, `movementRepository`, `inventoryService`, `dashboardService`).
  - `sales`: ventas directas, anulación y resumen de ventas (`salesRepository`, `salesService`).
  - `procedures`: procedimientos y procedimientos frecuentes (`proceduresRepository`, `proceduresService`, `templatesRepository`, `templatesService`).
  - `reports`: solo lectura; es el único lugar que combina dominios para totales y origen de los movimientos (`reportsService`, `movementOriginRepository`).
- **Dirección de dependencias**: `reports` usa `procedures`, `sales` e `inventory`; `procedures` y `sales` usan los repositorios de `inventory` para descontar y devolver stock; `inventory` nunca importa nada de `sales`, `procedures` ni `reports`.
- **`backend/shared/`** contiene utilidades compartidas entre dominios (`validation.js`, `normalize.js`, `text.js`).
- **`backend/database/`** y **`backend/backup/`** son infraestructura compartida (no lógica de un dominio), por eso viven fuera de `backend/modules/`.
- **Las transacciones SQLite** (registrar una entrada/salida, crear o anular una venta o un procedimiento y sus movimientos) están implementadas con `db.transaction(...)` de `better-sqlite3`, dentro de los servicios — nunca en los repositories.
- **Ningún módulo de Node.js ni SQLite se importa desde `src/`** (Renderer). Verificable con `grep -r "require('fs')\|from 'electron'" src/`.

---

## 3. Estructura de carpetas

```
Inventory_manager/
├── electron/                      Main Process
│   ├── main.js                    Crea la ventana, calcula rutas, hace la copia previa a migrar, arranca SQLite y el backup automático
│   ├── preload.js                 Única puerta Renderer↔Main (contextBridge)
│   └── ipc/
│       ├── index.js               Registro central de todos los handlers IPC
│       ├── ipcResult.js           Helper compartido: normaliza {success,data|message}
│       ├── systemHandlers.js      Handler de diagnóstico (ping), sin dominio
│       ├── backupHandlers.js      Backup, listado, restauración y exportación
│       ├── inventory/
│       │   ├── productHandlers.js
│       │   ├── movementHandlers.js
│       │   └── dashboardHandlers.js
│       ├── sales/
│       │   └── salesHandlers.js
│       ├── procedures/
│       │   └── procedureHandlers.js
│       └── reports/
│           └── reportsHandlers.js
│
├── backend/                       Main Process — lógica de datos
│   ├── database/
│   │   └── database.js            Conexión SQLite, ruta dev/producción, migraciones (PRAGMA user_version, esquema v3)
│   ├── backup/
│   │   └── backupService.js       Backup manual/automático, copia previa a migración, listado, restauración y exportación
│   ├── shared/
│   │   ├── validation.js          ValidationError, enteros, fechas ISO
│   │   ├── normalize.js           Normalización compartida de rangos, montos y paginación
│   │   └── text.js                Clave de comparación de nombres (sin tildes ni mayúsculas)
│   └── modules/
│       ├── inventory/
│       │   ├── productRepository.js
│       │   ├── movementRepository.js
│       │   ├── inventoryService.js    Validaciones + transacciones de entrada/salida
│       │   └── dashboardService.js    Consultas agregadas de solo lectura
│       ├── sales/
│       │   ├── salesRepository.js
│       │   └── salesService.js        Ventas directas, anulación y resumen
│       ├── procedures/
│       │   ├── proceduresRepository.js
│       │   ├── proceduresService.js   Procedimientos, anulación y resumen
│       │   ├── templatesRepository.js
│       │   └── templatesService.js    Procedimientos frecuentes
│       └── reports/
│           ├── reportsService.js          Totales y rankings de procedimientos y ventas
│           └── movementOriginRepository.js Origen de cada movimiento (manual, procedimiento o venta)
│
├── src/                            Renderer Process (React)
│   ├── main.jsx, App.jsx, index.html, index.css
│   ├── assets/                     Símbolo de C'MINE y fuente Kumbh Sans con su licencia OFL
│   ├── navigation/                 Rutas, barra de navegación e iconos (sin React Router)
│   ├── pages/                      Dashboard.jsx, Products.jsx, Movements.jsx, Sales.jsx, Backup.jsx
│   │   └── sales/                  ProceduresView, DirectSalesView, TemplatesView, ReportsView
│   ├── components/                 Formularios, tablas, reportes, paginación y piezas compartidas
│   │                                (ProductForm/Table, MovementForm/HistoryTable, ProcedureForm/HistoryTable,
│   │                                 TemplateForm/Table, SaleForm, SalesHistoryTable, SupplyLines,
│   │                                 ReportSummary, ReportRankings, LowStockTable, SectionTabs,
│   │                                 PageHeader, ConfirmDialog, Alert, ListSkeleton, Pagination,
│   │                                 ContinuousLine, DirectionIcon, styles)
│   ├── hooks/                      useProducts, useMovements, useProcedures, useProcedureTemplates,
│   │                                useSales, useReports, useDashboard, useBackup
│   ├── services/                   Adaptadores hacia window.api (sin lógica de negocio)
│   └── utils/                      Utilidades del renderer: fechas, formato, unidades, costos,
│                                    líneas de insumos y texto
│
├── scripts/                        Utilidades de desarrollo
│   ├── electron-node.mjs           Ejecuta scripts/tests con el Node de Electron
│   └── seed-dev-db.mjs             Carga datos de prueba en la BD de desarrollo
├── test/                           Pruebas automáticas (node:test, *.test.mjs) y helpers
├── data/                           Base de datos y WAL en DESARROLLO (data/consultorio.db)
├── backups/                        Backups en DESARROLLO
├── build/                          Recursos de empaquetado (íconos, entitlements)
├── resources/                      Recursos embebidos en la app empaquetada
├── electron.vite.config.mjs        Configuración de build (main/preload/renderer)
├── electron-builder.yml            Configuración del instalador
├── MANUAL_USUARIO.md               Manual para la usuaria final (la doctora)
└── package.json
```

---

## 4. Datos, esquema v3 y ubicación

| Entorno                    | Base de datos                                                                                   | Backups                                                           |
| -------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Desarrollo                 | `process.cwd()/data/consultorio.db` (en el worktree/directorio donde se ejecuta)                | `process.cwd()/backups/`                                          |
| Producción (app instalada) | `%APPDATA%/inventario-consultorio/database/consultorio.db` (`userData/database/consultorio.db`) | `%APPDATA%/inventario-consultorio/backups/` (`userData/backups/`) |

- En desarrollo, las rutas son relativas al directorio de trabajo (`process.cwd()`), así que **cada worktree tiene su propia BD** en `data/consultorio.db`.
- **Esquema actual: versión 3** (`CURRENT_SCHEMA_VERSION = 3`). Las migraciones viven en `backend/database/database.js` y se aplican en orden con `PRAGMA user_version`:
  - v1: `products`, `movements`, `users`.
  - v2: costos/precios en `products`, `sales` y `sale_items`.
  - v3: columnas `unit` e `is_sellable` en `products`; tablas `procedures`, `procedure_items`, `procedure_templates` y `procedure_template_items`; índices correspondientes. La migración v2 → v3 **solo añade** y nunca reconstruye `products`, `movements` ni `sales`.
- La app crea un **backup automático al iniciar**, como máximo uno cada 24 horas; se conservan las 30 copias más recientes con el patrón `backup_YYYY-MM-DD_HHMMSS.db` (por ejemplo `backup_2026-12-24_204009.db`; también se aceptan nombres de 4 dígitos o con sufijo `-2`).
- **Copia previa a la actualización**: si al arrancar encuentra una BD en una versión anterior (por ejemplo v2), crea `premigracion_v<version>_YYYY-MM-DD_HHMMSS.db` en la carpeta de backups **antes** de migrar. Esa copia no cumple el patrón de los backups normales: no aparece en «Copias disponibles» ni la borra la rotación de 30; se recupera con «Restaurar desde archivo…». Si no se puede crear la copia, no se migra y la app muestra un diálogo de error antes de cerrarse (hay un mensaje específico si la BD está dañada). Si la BD ya está en v3 o no existe, no se crea nada.
- Desde la pantalla "Copias de seguridad" se puede crear un **backup manual** en cualquier momento y **guardar una copia en otro disco**.
- Al restaurar una copia, la app crea antes una **copia de seguridad de los datos actuales** y luego **se reinicia** para abrir la BD restaurada. Las copias v1/v2 se migran a v3 al restaurar; las copias creadas por una versión más nueva se rechazan sin cambiar nada.
- Desinstalar la aplicación **no borra** la carpeta de datos (`userData`) — una reinstalación o actualización futura conserva la información del consultorio.

---

## 5. Rollback de 0.2.0 (esquema v3) a 0.1.0

La versión 0.1.0 no puede abrir una base de datos v3: muestra un error y se cierra. Esta guía sirve para volver a 0.1.0 conservando la copia previa a la actualización.

> **Se pierde lo registrado después de actualizar**: v0.1.0 no puede leer los procedimientos ni las ventas guardados en v3. Antes de bajar de versión, guarda una copia de los datos v3 con «Guardar copia en otro disco…» si quieres conservarlos.

1. Si la app 0.2.0 abre, usa **«Guardar copia en otro disco…»** en Copias de seguridad para conservar los datos v3.
2. Cierra la aplicación.
3. En `%APPDATA%\inventario-consultorio\`, cambia el nombre de la carpeta `database` a `database_v3`. **No la borres.**
4. Desinstala 0.2.0 (los datos no se borran) e instala `inventario-consultorio-0.1.0-setup.exe`.
5. Abre 0.1.0. Arranca vacía, y es lo esperado.
6. En **Copias de seguridad → «Restaurar desde archivo…»**, elige `%APPDATA%\inventario-consultorio\backups\premigracion_v2_….db`. La app se reinicia con los datos anteriores a la actualización.

Los backups `backup_….db` creados por 0.2.0 seguirán en la lista de 0.1.0, pero los rechazará sin cambiar nada.

---

## 6. Requisitos para desarrollar

- Node.js 20+
- En Windows: Visual Studio Build Tools con el workload "Desktop development with C++" (solo necesario si `better-sqlite3` tuviera que compilarse desde código fuente; normalmente usa binarios prebuilt).

## 7. Instalar dependencias

```bash
npm install
```

## 8. Desarrollo

```bash
npm run dev
```

Abre la ventana de Electron con hot-reload del renderer (React). Usa `data/consultorio.db` como base de datos dentro del directorio actual (cada worktree tiene su propia BD).

Para cargar datos de prueba en la BD de desarrollo del worktree:

```bash
npm run seed:dev
```

El seed crea:

- **20 productos**: los 15 originales (vendibles sueltos) más 5 insumos que solo se usan en procedimientos (2 en mL y 1 con costo $0).
- **235 movimientos**: 100 directos (60 entradas y 40 salidas), 5 entradas de los insumos nuevos, 60 de ventas y 70 de procedimientos.
- **60 ventas** de una línea repartidas en los últimos 30 días.
- **30 procedimientos** en los últimos 30 días: 20 de «Sueroterapia» (3 cortesías), 5 de «Curación simple» (con costo faltante) y 5 «Valoración» sin insumos.
- **3 procedimientos frecuentes**: «Sueroterapia» (3 insumos), «Curación simple» (2 insumos) y «Valoración» (sin insumos).
- **3 productos en stock bajo**.

Se niega a ejecutarse si la BD ya existe; para recrearla: `npm run seed:dev -- --force`.

## 9. Pruebas

```bash
npm test
```

Ejecuta las pruebas automáticas con `node:test` usando el Node de Electron (`scripts/electron-node.mjs`), sobre archivos `test/**/*.test.mjs`. Las pruebas usan BDs temporales y no tocan `data/`.

## 10. Compilar (sin empaquetar)

```bash
npm run build
```

Genera `out/main`, `out/preload` y `out/renderer`.

## 11. Generar el instalador de Windows

```bash
npm run build:win
```

Genera el instalador en:

```
dist/inventario-consultorio-<version>-setup.exe
```

Instalador NSIS, por usuario (no requiere permisos de administrador), con acceso directo en Escritorio y Menú Inicio. El nombre del archivo usa la versión de `package.json`; para 0.2.0 será `inventario-consultorio-0.2.0-setup.exe` cuando se actualice la versión al cerrar la versión.

## 12. Otros scripts

```bash
npm run lint      # ESLint
npm run format    # Prettier (reescribe todo el repo)
npm run start     # Preview de la build de producción sin generar instalador
```

---

## 13. Limitaciones conocidas

- **Versión en desarrollo**: la rama corresponde a 0.2.0, pero `package.json` sigue en `0.1.0` y el instalador 0.2.0 todavía no se publica; el cierre de versión actualiza la versión.
- Sin actualizaciones automáticas, firma digital, publicación en tiendas ni sincronización en la nube. Todo vive en este computador.
- El instalador no está firmado digitalmente: Windows SmartScreen puede advertir al ejecutarlo por primera vez.
- No hay exportación de reportes, usuarios ni permisos; la tabla `users` existe en el esquema pero no tiene interfaz.
- No se piden ni almacenan datos de pacientes. Los nombres de productos, procedimientos y frecuentes son solo del catálogo del consultorio.
- Los procedimientos ya registrados **no se pueden editar**: hay que anularlos (devuelve los insumos al inventario) y registrarlos de nuevo.
- La unidad de un producto (`unidad` o `mL`) solo se puede cambiar si no tiene movimientos y su cantidad es 0; para pasar un producto antiguo a mL hay que crear uno nuevo y dejar el anterior en 0.
- Cargar o corregir el costo de un producto **no recalcula** procedimientos ni ventas ya registrados: el costo se guarda como instantánea al registrar. Los registros con costo $0 muestran avisos de costo faltante.
- La ganancia mostrada es ingresos menos costo de insumos y productos vendidos; no incluye honorarios ni otros gastos del consultorio. Las salidas manuales de inventario no entran en la ganancia.
- El ticket promedio de procedimientos incluye las cortesías en el divisor (se muestra cuántas hubo y su costo). Los valores que no se pueden calcular se muestran como «—», no como 0.
- Un producto que está en un procedimiento frecuente no se puede eliminar; un producto con movimientos tampoco.
- El costo por mL se redondea al peso (mínimo $1 si el frasco cuesta más de $0), por eso `mL` se reserva para frascos compartidos entre varias dosis.
- La app es de instancia única y de un solo usuario local; no hay bloqueo por usuario ni historial de cambios de productos.
- Si se vuelve a 0.1.0 se pierden los datos registrados después de actualizar, y 0.1.0 rechaza las copias creadas en esquema v3.
