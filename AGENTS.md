# AGENTS.md

## Stack exacto

- **Shell de escritorio:** Electron 39 (`electron/main.js`, `electron/preload.js`)
- **UI:** React 19 + React DOM
- **Estilos:** Tailwind CSS 3 (PostCSS + autoprefixer). Identidad visual C'MINE: tokens en `tailwind.config.js` y sistema de diseño en `DESIGN.md` (documento local). Fuente Kumbh Sans incluida en la app (sin CDN).
- **Bundler:** electron-vite 5 (Vite 7 + `@vitejs/plugin-react`)
- **Base de datos:** SQLite con `better-sqlite3` 13
  - Desarrollo: `data/consultorio.db` y backups en `backups/`, relativos al directorio de trabajo (`process.cwd()`). Cada worktree tiene su propia BD.
  - Producción (app empaquetada): `userData/database/consultorio.db` y backups en `userData/backups/`.
- **Empaquetado:** electron-builder 26 · **Lint/Formato:** ESLint 9 + Prettier 3

## Desarrollo

```bash
npm install
npm run dev
```

Otros scripts: `npm run build`, `npm run start` (preview), `npm run build:win`.

- **Lint:** `npm run lint` · **Formato:** `npm run format` (reescribe todo el repo).
- **Empaquetado adicional:** `npm run build:unpack`, `build:mac`, `build:linux`.
- **Tests:** `npm test` (`node:test` con el Node de Electron mediante `scripts/electron-node.mjs`; pruebas en `test/**/*.test.mjs`).
- **Datos de prueba:** `npm run seed:dev` llena `data/consultorio.db` del worktree (20 productos, 235 movimientos, 60 ventas, 30 procedimientos y 3 frecuentes). Se niega si la BD ya existe, salvo con `--force`.

## Mapa de carpetas

### Proceso Main / Backend

- `electron/main.js` — ventana principal y registro de handlers.
- `electron/preload.js` — puente `window.api` (superficie IPC expuesta).
- `electron/ipc/` — handlers IPC: `system`, `inventory/`, `sales/`, `procedures/`, `reports/`, `backup`.
- `backend/database/` — conexión SQLite, esquema (v3) y migraciones.
- `backend/shared/` — utilidades compartidas entre dominios: validación, normalización de entradas (`normalize.js`) y claves de nombres (`text.js`).
- `backend/modules/inventory/` — servicios y repositorios de productos, movimientos y dashboard.
- `backend/modules/sales/` — repositorio y servicio de ventas directas de productos.
- `backend/modules/procedures/` — procedimientos (registro, anulación e insumos) y procedimientos frecuentes (`templates*`).
- `backend/modules/reports/` — totales de procedimientos y ventas, y origen de los movimientos. Es el único dominio que combina otros; solo lee.
- `backend/backup/` — servicio de respaldos y copia previa a las migraciones (`premigracion_v…`).

### Proceso Renderer / Frontend

- `src/main.jsx`, `src/App.jsx` — entrada y shell de React.
- `src/pages/` — vistas: Dashboard, Products, Movements, Sales («Procedimientos y ventas»), Backup.
- `src/pages/sales/` — las cuatro vistas de esa sección: `ProceduresView`, `DirectSalesView`, `TemplatesView` y `ReportsView`.
- `src/components/` — formularios, tablas, reportes y paginación (`Pagination.jsx`). Piezas compartidas de la UI: `PageHeader.jsx`, `SectionTabs.jsx` (vistas dentro de una sección), `SupplyLines.jsx` (líneas de insumos), `ConfirmDialog.jsx` (confirmaciones en lugar de `window.confirm`), `Alert.jsx` (`scrollOnShow` en los mensajes que responden a una acción), `ListSkeleton.jsx`, `DirectionIcon.jsx`, `ContinuousLine.jsx` (trazo del Dashboard) y `styles.js` (clases de botones y campos).
- `src/hooks/` — estado de cada vista; llaman a `src/services/`, nunca a `window.api` directamente. `useToday.js` da la fecha local de hoy y cambia sola al pasar el día.
- `src/services/` — envoltorios de `window.api`: son los únicos módulos del renderer que lo usan.
- `src/navigation/` — rutas, barra de navegación e iconos del menú (`NavIcon.jsx`).
- `src/utils/` — utilidades compartidas del renderer: fechas (`date.js`), formato de montos y cantidades (`format.js`), unidades (`units.js`), costo por mL (`cost.js`), líneas de insumos (`supplyLines.js`) y claves de nombres (`text.js`, igual que la del backend).
- `src/assets/` — símbolo de C'MINE (`cmine-symbol.png`) y la fuente Kumbh Sans con su licencia OFL (`fonts/`).
- `src/index.css` — Tailwind.

### Otros

- `src/index.html`; configs: `electron.vite.config.mjs`, `tailwind.config.js`, `eslint.config.mjs`.
- `build/` — recursos de electron-builder (`buildResources`): iconos del instalador (`icon.ico`, `icon.icns`, `icon.png`) y `entitlements.mac.plist`.
- `resources/` — solo `icon.png`.
- `scripts/` — utilidades de desarrollo: `electron-node.mjs` (ejecuta Node/Electron para tests y scripts) y `seed-dev-db.mjs` (datos de prueba).
- `test/` — pruebas automáticas (`node:test`, `*.test.mjs`) y helpers.
- `data/` (SQLite de desarrollo), `backups/` (backups de desarrollo).
- `out/` (salida de electron-vite), `dist/` (salida de electron-builder).
- Documentación en el repositorio: `README.md` y `MANUAL_USUARIO.md`.
- Documentos de trabajo (locales: están en `.gitignore`, no llegan a los worktrees nuevos y nunca se empaquetan; sus versiones de v0.2.0 siguen en el historial de git): `AGENTS.md` y `CLAUDE.md` (instrucciones de agentes, propias de cada persona), `PROYECT_SPEC.md`, `VENTAS_SPEC.md` y `PROCEDIMIENTOS_SPEC.md` (especificaciones, citadas en comentarios del código), `AUDIT.md`, `ROADMAP.md` (v0.2.0: contratos C8–C16 y olas), `ROADMAP_v0.1.0.md` (contratos C1–C7), `PRODUCT.md` y `DESIGN.md` (sistema de diseño de C'MINE).
- `.impeccable/` — datos de la herramienta de diseño Impeccable; está en `.gitignore`.
- `.gemini/` — configuración local de agentes; está en `.gitignore` y no se sube.
