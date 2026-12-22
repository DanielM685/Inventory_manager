# Inventario Consultorio

Aplicación de escritorio para la gestión de inventario de un consultorio médico pequeño. Permite a la doctora crear y editar productos, registrar entradas y salidas de stock, registrar ventas, ver un dashboard con el estado del inventario y reportes básicos, y crear o restaurar copias de seguridad locales — todo sin conexión a internet ni servidores externos.

La especificación completa del proyecto (arquitectura detallada, modelo de datos, reglas de negocio y fases de desarrollo) está en [PROYECT_SPEC.md](./PROYECT_SPEC.md). La especificación del dominio de ventas está en [VENTAS_SPEC.md](./VENTAS_SPEC.md). Este README resume lo necesario para desarrollar, compilar y distribuir la aplicación. Para instrucciones de uso dirigidas a la doctora, ver [MANUAL_USUARIO.md](./MANUAL_USUARIO.md).

---

## 1. Tecnologías

| Capa                        | Tecnología                             |
| --------------------------- | -------------------------------------- |
| Shell de escritorio         | Electron                               |
| Integración Electron + Vite | electron-vite                          |
| Interfaz (Renderer)         | React 19                               |
| Estilos                     | Tailwind CSS                           |
| Base de datos               | SQLite, vía `better-sqlite3` (sin ORM) |
| Empaquetado/instalador      | electron-builder (NSIS, Windows)       |

No se usa ninguna librería de routing (React Router): la navegación entre pantallas es un `useState` simple (ver `src/navigation/`).

---

## 2. Arquitectura

La aplicación separa estrictamente el **Main Process** (Node.js, acceso a datos) del **Renderer Process** (React, sin acceso a Node ni a SQLite), comunicados únicamente por IPC a través de un `preload.js` con `contextBridge`:

```
React (Renderer)
   ↓  window.api.* (expuesto por preload.js vía contextBridge)
preload.js  ── frontera de seguridad: contextIsolation + sandbox activados ──
   ↓  ipcRenderer.invoke(...)
electron/ipc/*Handlers.js   (Main Process, ipcMain.handle)
   ↓
backend/modules/<dominio>/*Service.js   (lógica de negocio, validaciones, transacciones)
   ↓
backend/modules/<dominio>/*Repository.js   (SQL puro, sin reglas de negocio)
   ↓
SQLite (better-sqlite3)
```

Puntos clave (ver sección 4 y 5 de `PROYECT_SPEC.md` para el detalle):

- **`src/services/*.js`** son adaptadores puros hacia `window.api` — no contienen lógica de negocio.
- **`backend/modules/<dominio>/`**: cada dominio de negocio agrupa sus repositories y services. Hoy existen `inventory` (productos, movimientos, dashboard) y `sales` (ventas y reportes). Dominios futuros se agregan como carpetas hermanas.
- **`backend/shared/`** contiene utilidades compartidas entre dominios (por ejemplo, validación). `sales` usa los repositorios de `inventory` para descontar y devolver stock; `inventory` nunca importa nada de `sales`.
- **`backend/database/`** y **`backend/backup/`** son infraestructura compartida (no lógica de un dominio), por eso viven fuera de `backend/modules/`.
- **Las transacciones SQLite** (ej. registrar una entrada/salida, o crear/anular una venta y sus movimientos) están implementadas con `db.transaction(...)` de `better-sqlite3`, dentro de los servicios — nunca en los repositories.
- **Ningún módulo de Node.js ni SQLite se importa desde `src/`** (Renderer). Verificable con `grep -r "require('fs')\|from 'electron'" src/`.

---

## 3. Estructura de carpetas

```
Inventory_manager/
├── electron/                      Main Process
│   ├── main.js                    Crea la ventana, arranca la conexión SQLite y el backup automático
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
│       └── sales/
│           └── salesHandlers.js
│
├── backend/                       Main Process — lógica de datos
│   ├── database/
│   │   └── database.js            Conexión SQLite, ruta dev/producción, migraciones (PRAGMA user_version)
│   ├── backup/
│   │   └── backupService.js       Backup manual/automático, listado, restauración y exportación
│   ├── shared/
│   │   └── validation.js          Validación compartida (ValidationError, enteros, fechas ISO)
│   └── modules/
│       ├── inventory/
│       │   ├── productRepository.js
│       │   ├── movementRepository.js
│       │   ├── inventoryService.js    Validaciones + transacciones de entrada/salida
│       │   └── dashboardService.js    Consultas agregadas de solo lectura
│       └── sales/
│           ├── salesRepository.js
│           └── salesService.js        Ventas, anulación y reportes
│
├── src/                            Renderer Process (React)
│   ├── main.jsx, App.jsx, index.html, index.css
│   ├── navigation/                 Qué pantalla se muestra (sin React Router)
│   ├── pages/                      Dashboard.jsx, Products.jsx, Movements.jsx, Sales.jsx, Backup.jsx
│   ├── components/                 Formularios, tablas, reportes, paginación y alertas
│   │                                (ProductForm/Table, MovementForm/HistoryTable, SaleForm,
│   │                                 SalesHistoryTable, SalesReports, LowStockTable, Pagination, Alert)
│   ├── hooks/                      useProducts, useMovements, useSales, useSalesReports,
│   │                                useDashboard, useBackup
│   ├── services/                   Adaptadores hacia window.api (sin lógica de negocio)
│   └── utils/                      Utilidades del renderer (fechas)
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
├── PROYECT_SPEC.md                 Especificación completa del proyecto
├── VENTAS_SPEC.md                  Especificación del dominio de ventas
├── MANUAL_USUARIO.md               Manual para la usuaria final (la doctora)
└── package.json
```

---

## 4. Datos y ubicación

| Entorno                    | Base de datos                                                                                   | Backups                                                           |
| -------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Desarrollo                 | `process.cwd()/data/consultorio.db` (en el worktree/directorio donde se ejecuta)                | `process.cwd()/backups/`                                          |
| Producción (app instalada) | `%APPDATA%/inventario-consultorio/database/consultorio.db` (`userData/database/consultorio.db`) | `%APPDATA%/inventario-consultorio/backups/` (`userData/backups/`) |

- En desarrollo, las rutas son relativas al directorio de trabajo (`process.cwd()`), así que **cada worktree tiene su propia BD** en `data/consultorio.db`.
- La app crea un **backup automático al iniciar**, como máximo uno cada 24 horas.
- Desde la pantalla "Copias de seguridad" se puede crear un **backup manual** en cualquier momento.
- Al restaurar una copia, la app crea antes una **copia de seguridad de los datos actuales** y luego **se reinicia** para abrir la BD restaurada.
- Desinstalar la aplicación **no borra** la carpeta de datos (`userData`) — una reinstalación o actualización futura conserva la información del consultorio.

---

## 5. Requisitos para desarrollar

- Node.js 20+
- En Windows: Visual Studio Build Tools con el workload "Desktop development with C++" (solo necesario si `better-sqlite3` tuviera que compilarse desde código fuente; normalmente usa binarios prebuilt).

## 6. Instalar dependencias

```bash
npm install
```

## 7. Desarrollo

```bash
npm run dev
```

Abre la ventana de Electron con hot-reload del renderer (React). Usa `data/consultorio.db` como base de datos dentro del directorio actual (cada worktree tiene su propia BD).

Para cargar datos de prueba en la BD de desarrollo del worktree:

```bash
npm run seed:dev
```

El seed crea 15 productos, 160 movimientos y 60 ventas. Se niega a ejecutarse si la BD ya existe; para recrearla: `npm run seed:dev -- --force`.

## 8. Pruebas

```bash
npm test
```

Ejecuta las pruebas automáticas con `node:test` usando el Node de Electron (`scripts/electron-node.mjs`), sobre archivos `test/**/*.test.mjs`. Las pruebas usan BDs temporales y no tocan `data/`.

## 9. Compilar (sin empaquetar)

```bash
npm run build
```

Genera `out/main`, `out/preload` y `out/renderer`.

## 10. Generar el instalador de Windows

```bash
npm run build:win
```

Genera el instalador en:

```
dist/inventario-consultorio-<version>-setup.exe
```

Instalador NSIS, por usuario (no requiere permisos de administrador), con acceso directo en Escritorio y Menú Inicio.

## 11. Otros scripts

```bash
npm run lint      # ESLint
npm run format    # Prettier (reescribe todo el repo)
npm run start     # Preview de la build de producción sin generar instalador
```

---

## 12. Limitaciones conocidas (MVP)

- Sin actualizaciones automáticas, firma digital, publicación en tiendas ni sincronización en la nube (ver sección 13 "Roadmap posterior al MVP" de `PROYECT_SPEC.md`).
- El instalador no está firmado digitalmente: Windows SmartScreen puede advertir al ejecutarlo por primera vez.
- El ícono de la aplicación es el genérico de Electron; falta reemplazarlo por un logo propio del consultorio (`build/icon.ico`).
- No hay exportación de reportes, usuarios ni permisos. Las ventas usan la fecha de negocio indicada al registrarlas.
