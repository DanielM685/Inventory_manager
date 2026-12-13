# AGENTS.md

## Stack exacto
- **Shell de escritorio:** Electron 39 (`electron/main.js`, `electron/preload.js`)
- **UI:** React 19 + React DOM
- **Estilos:** Tailwind CSS 3 (PostCSS + autoprefixer)
- **Bundler:** electron-vite 5 (Vite 7 + `@vitejs/plugin-react`)
- **Base de datos:** SQLite con `better-sqlite3` 13 → `data/consultorio.db`
- **Empaquetado:** electron-builder 26 · **Lint/Formato:** ESLint 9 + Prettier 3

## Desarrollo
```bash
npm install
npm run dev
```
Otros scripts: `npm run build`, `npm run start` (preview), `npm run build:win`.

## Mapa de carpetas

### Proceso Main / Backend
- `electron/main.js` — ventana principal y registro de handlers.
- `electron/preload.js` — puente `window.api` (superficie IPC expuesta).
- `electron/ipc/` — handlers IPC: `system`, `inventory/`, `sales/`, `backup`.
- `backend/database/` — conexión SQLite y esquema.
- `backend/modules/inventory/` — servicios y repositorios de productos, movimientos y dashboard.
- `backend/modules/sales/` — repositorio y servicio de ventas.
- `backend/backup/` — servicio de respaldos.

### Proceso Renderer / Frontend
- `src/main.jsx`, `src/App.jsx` — entrada y shell de React.
- `src/pages/` — vistas: Dashboard, Products, Movements, Sales, Backup.
- `src/components/` — formularios, tablas y reportes.
- `src/hooks/` — estado y llamadas a `window.api`.
- `src/services/` — envoltorios de `window.api` para el renderer.
- `src/navigation/` — rutas y barra de navegación.
- `src/index.css` — Tailwind.

### Otros
- `src/index.html`; configs: `electron.vite.config.mjs`, `tailwind.config.js`, `eslint.config.mjs`.
- `resources/` (iconos), `data/` (SQLite local), `backups/`, `build/`, `dist/`.

## Regla estricta
No modificar nada bajo `electron/` (incluye `preload.js` y los canales IPC) ni bajo `backend/` —ni renombrar, añadir o alterar canales IPC— a menos que el usuario lo solicite **explícitamente** en su petición. El trabajo por defecto se limita a `src/` y a la documentación de la raíz.
