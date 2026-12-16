# ROADMAP.md — Ejecución con Git Worktrees en paralelo

Fuente: `AGENTS.md` y `AUDIT.md` (2026-12-15).

## Reglas

1. **Perímetro cerrado:** cada bloque edita solo sus archivos. Si necesita otro, se detiene y se actualiza este roadmap.
2. **Olas:** los bloques de una misma ola van en paralelo. Una ola empieza cuando la anterior está fusionada en `main`.
3. **Checkboxes:** se marcan solo en `main`, después de fusionar. Ningún worktree edita `ROADMAP.md`.
4. **Sin formato global:** no ejecutar `npm run format` (reescribe todo el repo). Usar `npx prettier --write <archivos del bloque>`.
5. **Cada worktree** necesita su propio `npm install`. Antes de probar, confirmar qué base de datos usa la app, para no tocar datos reales.
6. **Lint por bloque:** `npx eslint <archivos>`. El `npm run lint` global solo quedará limpio al final.
7. **⚠** = ruta deducida o no nombrada en la documentación. Confirmarla en `main` antes de crear el worktree.

```bash
git worktree add ../inv-<nombre> -b <rama> main
# trabajar, verificar y hacer commit
git merge --no-ff <rama>          # desde main
git worktree remove ../inv-<nombre>
```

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

## Ola 1 — Red de seguridad

### [ ] 1. Infraestructura de pruebas (auditoría #4)
- **Worktree:** `inv-tests` · rama `chore/test-harness`
- **Archivos:** `package.json`, `package-lock.json`, `test/harness/**` (nuevo), `test/smoke.test.js` (nuevo).
- **Agente:** Claude Code.
- **Tareas:**
  - [ ] Crear el script `npm test`, que descubra `test/*.test.js` sin tener que editar `package.json` después.
  - [ ] Probar con una base temporal, nunca con `data/consultorio.db`.
  - [ ] Ejecutar las pruebas con el Node de Electron si `better-sqlite3` falla por `NODE_MODULE_VERSION`.
- **Verificación:** `npm test` pasa y la app sigue arrancando con `npm run dev`.

---

## Ola 2 — Backend y contratos de datos (en paralelo)

### [ ] 2. Migraciones y proceso Main (#2, #3, #12, aviso de build)
- **Worktree:** `inv-db` · rama `fix/db-migrations`
- **Archivos:** `backend/database/database.js`, `electron/main.js`, `package.json`, `test/database.test.js` (nuevo).
- **Agente:** Claude Code.
- **Tareas:**
  - [ ] Ejecutar las migraciones en transacción, incluido `user_version`.
  - [ ] Asignar `dbInstance` solo después de migrar.
  - [ ] Mostrar el fallo de BD al usuario y no operar sin migrar.
  - [ ] Validar el protocolo en `shell.openExternal` y bloquear una segunda instancia.
  - [ ] Añadir `"type": "module"` solo si el build y el arranque siguen funcionando (puede cambiar cómo se cargan main y preload).
- **Verificación:** `npm test` (una migración que falla no deja esquema parcial); `npm run build`; `npm run start` abre la app y un segundo arranque no crea otra ventana.

### [ ] 3. Contratos de inventario (#8, #10)
- **Worktree:** `inv-inventory` · rama `fix/inventory-contracts`
- **Archivos:** `backend/modules/inventory/inventoryService.js`, `backend/modules/inventory/movementRepository.js`, `backend/modules/inventory/productRepository.js`, `backend/modules/inventory/dashboardService.js`, `electron/ipc/inventory/productHandlers.js`, `test/inventory.test.js` (nuevo).
- **Agente:** Claude Code.
- **Tareas:**
  - [ ] Rechazar decimales en cantidades y montos.
  - [ ] Contar los movimientos recientes sin el tope de 10, sin cambiar la forma de la respuesta.
  - [ ] Corregir el formato de estos archivos.
- **Verificación:** `npm test`; `npx eslint` sobre los archivos del bloque.

### [ ] 4. Contratos de ventas (#10)
- **Worktree:** `inv-sales-api` · rama `fix/sales-contracts`
- **Archivos:** `backend/modules/sales/salesService.js`, `backend/modules/sales/salesRepository.js`, `electron/ipc/sales/salesHandlers.js`, `test/sales.test.js` (nuevo).
- **Agente:** Claude Code.
- **Tareas:**
  - [ ] Rechazar decimales en cantidades y montos.
  - [ ] Cubrir con pruebas la venta, la anulación, el stock y la fecha local.
  - [ ] Corregir el formato de estos archivos.
- **Verificación:** `npm test`; `npx eslint` sobre los archivos del bloque.

### [ ] 5. Rotación de backups (#9, parte 1)
- **Worktree:** `inv-backup` · rama `fix/backup-rotation`
- **Archivos:** `backend/backup/backupService.js`, `electron/ipc/backupHandlers.js`, `test/backup.test.js` (nuevo).
- **Agente:** Claude Code.
- **Tareas:**
  - [ ] Rotar los backups con una política de retención definida.
  - [ ] Corregir el formato del handler.
- **Verificación:** `npm test` en una carpeta temporal (conserva los N más recientes y no borra archivos ajenos).

---

## Ola 3 — Interfaces por vista (en paralelo)

Ningún bloque de esta ola cambia `preload.js`, `electron/ipc/`, `backend/` ni `src/services/`. `useProducts.js` pertenece al bloque 6; los demás solo lo consumen, sin cambiar lo que devuelve.

### [ ] 6. Productos (#7)
- **Worktree:** `inv-ui-products` · rama `fix/ui-products`
- **Archivos:** `src/hooks/useProducts.js`, `src/components/ProductForm.jsx`, `src/components/ProductTable.jsx`, `src/pages/Products.jsx` ⚠.
- **Agente:** OpenCode.
- **Tareas:**
  - [ ] Descartar respuestas de búsqueda antiguas.
  - [ ] Corregir `set-state-in-effect` y el formato.
- **Verificación:** lint del bloque; `npm run build`; buscar escribiendo rápido, crear, editar y eliminar.

### [ ] 7. Movimientos (#6)
- **Worktree:** `inv-ui-movements` · rama `fix/ui-movements`
- **Archivos:** `src/pages/Movements.jsx`, `src/hooks/useMovements.js`, `src/components/MovementHistoryTable.jsx`.
- **Agente:** OpenCode.
- **Tareas:**
  - [ ] Mostrar el error de carga de productos en lugar de "No hay productos".
  - [ ] Corregir `set-state-in-effect`.
- **Verificación:** lint del bloque; `npm run build`; simular un fallo de carga y registrar una entrada y una salida.

### [ ] 8. Ventas (#5, #6)
- **Worktree:** `inv-ui-sales` · rama `fix/ui-sales`
- **Archivos:** `src/pages/Sales.jsx`, `src/hooks/useSales.js`, `src/hooks/useSalesReports.js`, `src/components/SaleForm.jsx`, `src/components/SalesHistoryTable.jsx`, `src/components/SalesReports.jsx`.
- **Agente:** OpenCode.
- **Tareas:**
  - [ ] Mostrar los errores de reportes y de carga de productos.
  - [ ] Ajustar los campos para que solo acepten enteros.
  - [ ] Corregir `set-state-in-effect`, comillas sin escapar y formato.
- **Verificación:** lint del bloque; `npm run build`; vender, anular y consultar reportes.

### [ ] 9. Dashboard
- **Worktree:** `inv-ui-dashboard` · rama `fix/ui-dashboard`
- **Archivos:** `src/pages/Dashboard.jsx`, `src/hooks/useDashboard.js`, `src/components/LowStockTable.jsx`, `src/navigation/AppNavigator.jsx`.
- **Agente:** OpenCode.
- **Tareas:**
  - [ ] Corregir `set-state-in-effect`, comillas sin escapar y formato.
- **Verificación:** lint del bloque; `npm run build`; comprobar que el conteo de movimientos recientes puede superar 10.

---

## Ola 4 — Funciones que cruzan capas (una tras otra)

Los bloques 10 y 11 comparten `preload.js`: **no ejecutarlos en paralelo**.

### [ ] 10. Paginación de historiales (#13)
- **Worktree:** `inv-pagination` · rama `feat/history-pagination`
- **Archivos:** `backend/modules/inventory/movementRepository.js`, `backend/modules/inventory/inventoryService.js`, `backend/modules/inventory/dashboardService.js`, `backend/modules/sales/salesRepository.js`, `backend/modules/sales/salesService.js`, `electron/ipc/inventory/` (handler de movimientos ⚠), `electron/ipc/sales/salesHandlers.js`, `electron/preload.js`, `src/services/` (movimientos y ventas ⚠), `src/hooks/useMovements.js`, `src/hooks/useSales.js`, `src/components/MovementHistoryTable.jsx`, `src/components/SalesHistoryTable.jsx`, `src/pages/Movements.jsx`, `src/pages/Sales.jsx`, `test/pagination.test.js` (nuevo).
- **Agente:** Claude Code.
- **Tareas:**
  - [ ] Definir primero el contrato (`limit`/`offset` y total) y después la interfaz.
  - [ ] Comprobar que dashboard y reportes siguen usando todos los datos.
- **Verificación:** `npm test`; `npm run build`; navegar entre páginas en ambos historiales y comparar los totales.

### [ ] 11. Restaurar backups (#9, parte 2)
- **Worktree:** `inv-restore` · rama `feat/backup-restore`
- **Archivos:** `backend/backup/backupService.js`, `backend/database/database.js`, `electron/ipc/backupHandlers.js`, `electron/preload.js`, `src/services/` (backup ⚠), `src/hooks/` (backup ⚠, si existe), `src/pages/Backup.jsx`, `test/restore.test.js` (nuevo).
- **Agente:** Claude Code.
- **Tareas:**
  - [ ] Validar el archivo elegido y hacer un backup de la BD actual antes de reemplazarla.
  - [ ] Pedir confirmación, cerrar la conexión, restaurar y reiniciar.
  - [ ] Permitir guardar una copia en otro disco.
- **Verificación:** `npm test`; restaurar con una BD de prueba; un archivo corrupto se rechaza sin perder datos.

---

## Ola 5 — Entrega (en paralelo)

### [ ] 12. Empaquetado (#11, #15)
- **Worktree:** `inv-packaging` · rama `chore/packaging`
- **Archivos:** `electron-builder.yml`, `resources/`, `build/`.
- **Agente:** OpenCode.
- **Tareas:**
  - [ ] Excluir del instalador `AGENTS.md`, `CLAUDE.md`, `AUDIT.md`, `ROADMAP.md` y `test/`.
  - [ ] Reemplazar el icono genérico (requiere que se entregue el icono).
- **Verificación:** `npm run build:unpack` y revisar el contenido del paquete; `npm run build:win`.

### [ ] 13. Documentación (#14)
- **Worktree:** `inv-docs` · rama `docs/sales-and-restore`
- **Archivos:** `README.md`, `MANUAL_USUARIO.md`, `AGENTS.md`.
- **Agente:** OpenCode.
- **Tareas:**
  - [ ] Documentar ventas, precios, costos y restauración.
  - [ ] Añadir `npm test` a `AGENTS.md`.
- **Verificación:** seguir el manual en la app y confirmar que cada paso existe.

---

## Cierre (en `main`)

- [ ] `npm run lint` sin errores.
- [ ] `npm test` y `npm run build` correctos.
- [ ] Instalador probado en Windows.

## Fuera de este roadmap

- **Ya corregido:** fecha en UTC (#1).
- **Decisión pendiente:** las ventas antiguas guardadas después de las 19:00 pueden tener la fecha del día siguiente. Corregirlas modifica datos reales.
- **Sin tarea:** exportar reportes (fuera de alcance), tabla `users` (futuro) y API sin consumidor (`system.ping`, `products.getById`, `movements.getByProduct`).
- **Sin medir:** bundle del renderer de 744 kB (la auditoría no lo marca como problema).
