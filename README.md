# Inventario Consultorio

Aplicación de escritorio para la gestión de inventario de un consultorio médico pequeño. Permite a la doctora crear y editar productos, registrar entradas y salidas de stock, ver un dashboard con el estado del inventario, y crear copias de seguridad locales — todo sin conexión a internet ni servidores externos.

La especificación completa del proyecto (arquitectura detallada, modelo de datos, reglas de negocio y fases de desarrollo) está en [PROYECT_SPEC.md](./PROYECT_SPEC.md). Este README resume lo necesario para desarrollar, compilar y distribuir la aplicación. Para instrucciones de uso dirigidas a la doctora, ver [MANUAL_USUARIO.md](./MANUAL_USUARIO.md).

---

## 1. Tecnologías

| Capa | Tecnología |
|---|---|
| Shell de escritorio | Electron |
| Integración Electron + Vite | electron-vite |
| Interfaz (Renderer) | React 19 |
| Estilos | Tailwind CSS |
| Base de datos | SQLite, vía `better-sqlite3` (sin ORM) |
| Empaquetado/instalador | electron-builder (NSIS, Windows) |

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
backend/modules/inventory/*Service.js   (lógica de negocio, validaciones, transacciones)
   ↓
backend/modules/inventory/*Repository.js   (SQL puro, sin reglas de negocio)
   ↓
SQLite (better-sqlite3)
```

Puntos clave (ver sección 4 y 5 de `PROYECT_SPEC.md` para el detalle):

- **`src/services/*.js`** son adaptadores puros hacia `window.api` — no contienen lógica de negocio.
- **`backend/modules/<dominio>/`**: cada dominio de negocio (hoy solo `inventory`) agrupa sus repositories y services juntos, en vez de carpetas planas `repositories/`/`services/`. Dominios futuros (pacientes, facturación, etc.) se agregarían como carpetas hermanas.
- **`backend/database/`** y **`backend/backup/`** son infraestructura compartida (no lógica de un dominio), por eso viven fuera de `backend/modules/`.
- **Las transacciones SQLite** (ej. registrar una entrada/salida, que debe actualizar `products.quantity` e insertar en `movements` de forma atómica) están implementadas con `db.transaction(...)` de `better-sqlite3`, únicamente dentro de `inventoryService.js` — nunca en los repositories.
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
│       ├── backupHandlers.js      Backup manual, sin dominio (infraestructura)
│       └── inventory/
│           ├── productHandlers.js
│           ├── movementHandlers.js
│           └── dashboardHandlers.js
│
├── backend/                       Main Process — lógica de datos
│   ├── database/
│   │   └── database.js            Conexión SQLite, ruta dev/producción, migraciones (PRAGMA user_version)
│   ├── backup/
│   │   └── backupService.js       Backup manual y automático (SQLite Online Backup API)
│   └── modules/
│       └── inventory/
│           ├── productRepository.js
│           ├── movementRepository.js
│           ├── inventoryService.js    Validaciones + transacciones de entrada/salida
│           └── dashboardService.js    Consultas agregadas de solo lectura
│
├── src/                            Renderer Process (React)
│   ├── main.jsx, App.jsx, index.html, index.css
│   ├── navigation/                 Qué pantalla se muestra (sin React Router)
│   ├── pages/                      Dashboard.jsx, Products.jsx, Movements.jsx, Backup.jsx
│   ├── components/                 ProductForm, ProductTable, MovementForm, MovementHistoryTable,
│   │                                LowStockTable, Alert
│   ├── hooks/                      useProducts, useMovements, useDashboard, useBackup
│   └── services/                   Adaptadores hacia window.api (sin lógica de negocio)
│
├── data/                           Base de datos y WAL en DESARROLLO (data/consultorio.db)
├── backups/                        Backups en DESARROLLO
├── build/                          Recursos de empaquetado (íconos, entitlements)
├── resources/                      Recursos embebidos en la app empaquetada
├── electron.vite.config.mjs        Configuración de build (main/preload/renderer)
├── electron-builder.yml            Configuración del instalador
├── PROYECT_SPEC.md                 Especificación completa del proyecto
├── MANUAL_USUARIO.md               Manual para la usuaria final (la doctora)
└── package.json
```

---

## 4. Datos y ubicación en producción

| Entorno | Base de datos | Backups |
|---|---|---|
| Desarrollo | `data/consultorio.db` (dentro del repo) | `backups/` (dentro del repo) |
| Producción (app instalada) | `%APPDATA%/inventario-consultorio/database/consultorio.db` | `%APPDATA%/inventario-consultorio/backups/` |

- La app crea un **backup automático al iniciar**, como máximo uno cada 24 horas.
- Desde la pantalla "Copias de seguridad" se puede crear un **backup manual** en cualquier momento.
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

Abre la ventana de Electron con hot-reload del renderer (React). Usa `data/consultorio.db` como base de datos.

## 8. Compilar (sin empaquetar)

```bash
npm run build
```

Genera `out/main`, `out/preload` y `out/renderer`.

## 9. Generar el instalador de Windows

```bash
npm run build:win
```

Genera el instalador en:

```
dist/inventario-consultorio-<version>-setup.exe
```

Instalador NSIS, por usuario (no requiere permisos de administrador), con acceso directo en Escritorio y Menú Inicio.

## 10. Otros scripts

```bash
npm run lint      # ESLint
npm run format    # Prettier
npm run start     # Preview de la build de producción sin generar instalador
```

---

## 11. Limitaciones conocidas (MVP)

- Sin actualizaciones automáticas, firma digital, publicación en tiendas ni sincronización en la nube (ver sección 13 "Roadmap posterior al MVP" de `PROYECT_SPEC.md`).
- El instalador no está firmado digitalmente: Windows SmartScreen puede advertir al ejecutarlo por primera vez.
- El ícono de la aplicación es el genérico de Electron; falta reemplazarlo por un logo propio del consultorio (`build/icon.ico`).
