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
- **Datos de prueba:** `npm run seed:dev` llena `data/consultorio.db` del worktree (15 productos, 160 movimientos, 60 ventas). Se niega si la BD ya existe, salvo con `--force`.

## Mapa de carpetas

### Proceso Main / Backend

- `electron/main.js` — ventana principal y registro de handlers.
- `electron/preload.js` — puente `window.api` (superficie IPC expuesta).
- `electron/ipc/` — handlers IPC: `system`, `inventory/`, `sales/`, `backup`.
- `backend/database/` — conexión SQLite y esquema.
- `backend/shared/` — utilidades compartidas entre dominios (validación).
- `backend/modules/inventory/` — servicios y repositorios de productos, movimientos y dashboard.
- `backend/modules/sales/` — repositorio y servicio de ventas.
- `backend/backup/` — servicio de respaldos.

### Proceso Renderer / Frontend

- `src/main.jsx`, `src/App.jsx` — entrada y shell de React.
- `src/pages/` — vistas: Dashboard, Products, Movements, Sales, Backup.
- `src/components/` — formularios, tablas, reportes y paginación (`Pagination.jsx`). Piezas compartidas de la UI: `PageHeader.jsx`, `ConfirmDialog.jsx` (confirmaciones en lugar de `window.confirm`), `Alert.jsx`, `ListSkeleton.jsx`, `DirectionIcon.jsx`, `ContinuousLine.jsx` (trazo del Dashboard) y `styles.js` (clases de botones y campos).
- `src/hooks/` — estado de cada vista; llaman a `src/services/`, nunca a `window.api` directamente.
- `src/services/` — envoltorios de `window.api`: son los únicos módulos del renderer que lo usan.
- `src/navigation/` — rutas, barra de navegación e iconos del menú (`NavIcon.jsx`).
- `src/utils/` — utilidades compartidas del renderer: fechas (`date.js`) y formato de montos y números (`format.js`).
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
- Documentos de trabajo (en git solo mientras dura v0.2.0; después vuelven a `.gitignore`; nunca se empaquetan): `AGENTS.md` y `CLAUDE.md` (instrucciones de agentes, propias de cada persona), `PROYECT_SPEC.md`, `VENTAS_SPEC.md` y `PROCEDIMIENTOS_SPEC.md` (especificaciones, citadas en comentarios del código), `AUDIT.md`, `ROADMAP.md` (contratos C1–C7 y olas), `ROADMAP_v0.1.0.md`, `PRODUCT.md` y `DESIGN.md` (sistema de diseño de C'MINE).
- `.impeccable/` — datos de la herramienta de diseño Impeccable; está en `.gitignore`.
- `.gemini/` — configuración local de agentes; está en `.gitignore` y no se sube.
