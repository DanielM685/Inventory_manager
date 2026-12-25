# ROADMAP.md — v0.2.0: Procedimientos

Fuentes: `PROCEDIMIENTOS_SPEC.md` (la «spec»), `AGENTS.md`, `DESIGN.md` y verificación del repositorio en `main` (`e8a4d53`, tag `v0.1.0`, 2026-12-24).

> **Estado: EN CURSO.** Olas 0 a 8 completas (2026-12-25; 252 pruebas). Cierre en curso: versión 0.2.0 e instalador generados; instalación probada. Falta publicar. El roadmap de v0.1.0 está cerrado y archivado en `ROADMAP_v0.1.0.md`.

## Estado real verificado (2026-12-24)

- 131 pruebas pasan, `npx eslint .` da 0 problemas y `main` coincide con el tag `v0.1.0`.
- **Esquema v2.** `products` no tiene campo de unidad. `sale_price` es `NOT NULL DEFAULT 0`, así que no distingue «sin precio» de «$0».
- **`main.js` migra antes del backup automático**, y este se omite si hay uno de menos de 24 h: hoy no quedaría una copia de la BD v2.
- **No hay datos reales.** La doctora confirmó el 2026-12-24 que no ha usado v0.1.0 y que esperará a v0.2.0. Puede existir una BD v2 vacía si abrió el programa, así que v3 sigue siendo una migración aparte, aditiva y con copia previa.
- **Comprobado en BDs desechables** creadas con el código de v0.1.0 y `seed:dev`:
  - El SQL v3 de la spec §4 deja idénticas todas las filas de v2.
  - Reconstruir `sales` dentro de una migración borra todos los `sale_items`.
  - Una conexión de solo lectura copia también lo pendiente en el `-wal`.
  - El código de v0.1.0 restaura una copia `premigracion_v2_*.db`.

## Documentos compartidos

Mientras dura v0.2.0, los documentos de trabajo **están en git** y cada worktree recibe su copia al crearse desde `main`. Al cerrar se vuelven a ignorar (ver Cierre). La versión que manda es la de la carpeta principal:

```
C:\Users\user\Documents\VScode\Inventory_manager\
```

| Documento | Para qué |
|---|---|
| `ROADMAP.md` | Tu bloque, su perímetro y los contratos |
| `PROCEDIMIENTOS_SPEC.md` | Reglas de negocio, SQL, cálculos y textos de la interfaz |
| `AGENTS.md` | Stack, comandos y mapa de carpetas |
| `DESIGN.md` | Sistema de diseño (bloques de UI) |
| `VENTAS_SPEC.md`, `PROYECT_SPEC.md` | Arquitectura y dominio de ventas |
| `ROADMAP_v0.1.0.md`, `AUDIT.md` | Historial y contratos C1–C7 completos |

- El coordinador hace commit de los cambios en los documentos **antes** de lanzar cada ola.
- Si un documento no aparece en la raíz del worktree, léelo en la ruta absoluta de arriba. No sigas sin él.
- **Son de solo lectura para los bloques.** Ninguna rama los incluye en sus commits: solo los cambia el coordinador en `main`.

## Reglas

1. **Perímetro cerrado:** cada bloque edita solo los archivos que tiene listados, incluidos los nuevos. Si hace falta otro, el bloque se detiene y primero se actualiza este roadmap.
2. **Olas:** los bloques de una misma ola corren en paralelo y ningún archivo aparece en dos de ellos. Una ola empieza cuando la anterior está fusionada en `main`.
3. **Contratos:** un bloque no cambia un contrato que no le pertenece. Si lo necesita, se detiene.
4. **Checkboxes:** los marca el coordinador en la carpeta principal, después de fusionar.
5. **Formato:** nunca `npm run format`. Usar `npx prettier --write <archivos del perímetro>`.
6. **Lint por bloque:** `npx eslint <archivos del perímetro>` debe dar **0 problemas**.
7. **Dependencias:** `node_modules` está compartido por Orca, así que **no se ejecuta `npm install`**. Ningún bloque de v0.2.0 cambia dependencias. Si alguno lo necesitara, se detiene: instalar en un worktree cambiaría el `node_modules` de todos.
8. **Datos:** cada worktree tiene su propia `data/consultorio.db`, que se llena con `npm run seed:dev`. Nunca copiar una BD real a un worktree.
9. **`preload.js` tiene un solo dueño por ola:** bloque 6 (Ola 3) y bloque 16 (Ola 6).
10. **Revisión antes de fusionar:** el orquestador revisa `git diff --stat` y el diff completo de los archivos clave (esquema, contratos y validaciones) y lo compara con el contrato. No se lanza un worker solo para auditar. Las correcciones las hace el worker del bloque.
11. **Textos de la interfaz:** se copian de la spec §5 y §8. Si falta uno, se escribe en español, tuteando y sin tecnicismos.
12. **Comandos:** los ejemplos con `grep` son para Git Bash.

### Agentes

Cada bloque indica `Entorno · Modelo · esfuerzo` (bajo / medio / alto). En OpenCode no se indica esfuerzo.

| Entorno · Modelo | Úsalo para | Bloques |
|---|---|---|
| **Claude Code · Opus** | Arquitectura crítica, integridad de datos y auditoría final | 1, 5, 18 |
| **Claude Code · Sonnet** | Superficie IPC/preload | 6, 16 |
| **Antigravity · Neon** (más capaz) | Lógica de dominio con pruebas y la UI principal, sobre contratos ya escritos | 3, 4, 12 |
| **Antigravity · Helio** (ligero) | Hooks acotados, utilidades con pruebas y UI con flujos sensibles | 2, 9, 11, 13, 14 |
| **OpenCode** (gratuito) | UI mecánica, datos de prueba y documentación | 7, 8, 10, 15, 17, 19 |

### Flujo

Crear el worktree **desde Orca**, con el nombre y la rama del bloque y base `main`, para que enlace `node_modules`. Después:

```bash
# en el worktree: trabajar, verificar y hacer commit
npx prettier --write <perímetro> && npx eslint <perímetro> && npm test && npm run build

# en la carpeta principal, tras la revisión
git merge --no-ff <rama>
npm test && npx eslint . && npm run build
```

Un worktree creado con `git worktree add` no trae `node_modules`: hay que hacer un `npm install` propio.

### Mapa de olas

| Ola | Bloques en paralelo | Resultado |
|---|---|---|
| 0 | 0 | Exclusiones confirmadas y rutas compartidas |
| 1 | 1, 2 | Esquema v3, copia previa y utilidades |
| 2 | 3, 4, 5 | Reglas de productos, ventas y procedimientos |
| 3 | 6, 7 | Reportes, IPC y datos de prueba |
| 4 | 8, 9, 10, 11 | Navegación, Productos, Movimientos, Dashboard y piezas comunes |
| 5 | 12, 13, 14, 15 | Las cuatro vistas de «Procedimientos y ventas» |
| 6 | 16, 17, 19 | Limpieza de IPC, manual y README, y mensajes a la vista |
| 7 | 18 | Auditoría final |
| 8 | 20, 21, 22 | Correcciones de la auditoría |
| Cierre | — | Versión, documentos e instalador |

---

## Contratos

### Vigentes de v0.1.0 (C1–C7)

Siguen en vigor. El texto completo está en `ROADMAP_v0.1.0.md`, y los comentarios del código que citan «C1»–«C7 de ROADMAP.md» se refieren a ellos.

| Contrato | Resumen | Cambio en v0.2.0 |
|---|---|---|
| C1 — Inicialización | `backend/` no importa `electron`; `initDatabase` migra; rutas fijas | `main.js` llama a la copia previa antes de `initDatabase` (C9) |
| C2 — Validación | `ValidationError`, `toInteger`, `isIsoDate` | Ninguno |
| C3 — Resumen del Dashboard | `{ totalProducts, lowStockCount, recentMovementsCount }` | Ninguno |
| C4 — Backups | Nombre `backup_…`, patrón y retención de 30 | Ninguno: la copia previa queda fuera del patrón |
| C5 — Restauración | IPC de `window.api.backup` | Ninguno |
| C6 — Paginación | `{ items, total, limit, offset }`, límite 1–200 | Se aplica también a procedimientos |
| C7 — Hooks | Carga con `let active`; forma de `useProducts()` | Se aplica a los hooks nuevos |

### C8 — Esquema v3 (dueño: bloque 1)

- `CURRENT_SCHEMA_VERSION = 3`. La migración ejecuta **literalmente** el SQL de la spec §4.
- Solo añade. No hay `UPDATE`, `DROP` ni reconstrucción de tablas.
- No inserta procedimientos frecuentes.

### C9 — Copia previa a la migración (dueño: bloque 1)

`backupService.js` exporta `backupBeforeMigration(databasePath)`:

- Devuelve `{ created: false }`, o `{ created: true, fileName, path, fromVersion }`.
- Solo copia si `1 ≤ user_version < CURRENT_SCHEMA_VERSION`. No depende de la antigüedad de otros backups.
- Nombre: `premigracion_v<versión>_YYYY-MM-DD_HHMMSS.db`, con sufijo `-2`, `-3`… si ya existe. No cumple el patrón C4, así que no se lista ni se rota.
- Abre la BD en solo lectura, copia con `db.backup` dentro de la cola de operaciones y verifica la copia (`integrity_check` y `user_version`).
- Si algo falla, borra la copia parcial y lanza el error. `main.js` no llama entonces a `initDatabase`: muestra el diálogo en español de la spec §6.2 y cierra la app. Nunca se cierra en silencio.
- Si la BD está dañada, el error lleva `code = DAMAGED_DATABASE_CODE` y `main.js` muestra el otro diálogo de la spec §6.2.
- Orden en `main.js`: `configureBackupsDir` → `await backupBeforeMigration` → `initDatabase`.

### C10 — Productos (dueño: bloque 3)

- Un producto incluye `unit: 'unidad' | 'mL'` e `is_sellable: 0 | 1`.
- `inventoryService` exporta `PRODUCT_UNITS = ['unidad', 'mL']`.
- `createProduct` y `updateProduct` aceptan `unit` e `is_sellable` (`true`, `false`, `0` o `1`).
  - Al crear sin ellos: `'unidad'` y `1`. Así las llamadas existentes no cambian.
  - Al editar sin ellos: conservan su valor.
  - Con `is_sellable = 0`, `sale_price` se guarda en `0`.
- `updateProduct` rechaza cambiar `unit` si hay movimientos o la cantidad no es 0.
- `deleteProduct` convierte un error `SQLITE_CONSTRAINT*` en `ValidationError`.
- Los movimientos incluyen `product_unit`, y los productos con stock bajo, `unit`.
- No cambia ninguna firma de los repositories.

### C11 — Procedimientos (dueño: bloque 5)

`backend/modules/procedures/proceduresService.js`:

| Función | Devuelve |
|---|---|
| `createProcedure({ name, procedure_date, price, items, save_as_template })` | `{ procedure, items, template_created }` |
| `cancelProcedure(id)` | `true` |
| `getProceduresPage({ limit, offset })` | C6, con `procedure` en `items` |
| `getProcedureItems(id)` | `item[]` |
| `getSummary({ from, to })` | `{ count, courtesy_count, courtesy_cost, revenue, cost, profit, average_ticket, missing_cost_count }` |
| `getTopProcedures({ from, to, metric, limit })` | `[{ name_key, name, count, courtesy_count, revenue, cost, profit, margin }]` |
| `getSupplyUsage({ from, to, metric, limit })` | `[{ product_id, product_name, product_unit, quantity_used, procedure_count, cost, missing_cost }]` |

- `procedure`: `{ id, name, name_key, procedure_date, price, created_at, item_count, cost, profit, missing_cost }`.
- `item`: `{ id, procedure_id, product_id, product_name, product_unit, movement_id, quantity, unit_cost }`.
- **Entrada:** `items` es `[{ product_id, quantity }]`; `[]` y `undefined` son válidos. `price` es obligatorio.
- **`save_as_template`:** crea el frecuente en la misma transacción, con `suggested_price = price` si es mayor que 0 y `null` si no. Si ya existe uno con esa clave, no falla y `template_created` es `false`.
- **Orden de la página:** `procedure_date DESC, created_at DESC, id DESC`.
- **`metric`:** `count` (por defecto), `revenue`, `profit` o `margin` en `getTopProcedures`; `cost` (por defecto) o `procedures` en `getSupplyUsage`. Se elige de una lista fija, sin interpolar texto recibido.
- **`average_ticket`:** entero, o `null` sin procedimientos. **`margin`:** `null` si los ingresos son 0, y va al final del orden.
- `missing_cost` es `0` o `1`.

### C12 — Procedimientos frecuentes (dueño: bloque 5)

`backend/modules/procedures/templatesService.js`:

| Función | Devuelve |
|---|---|
| `listTemplates()` | `template[]`, ordenados por `name_key` |
| `createTemplate({ name, suggested_price, items })` | `template` |
| `updateTemplate(id, { name, suggested_price, items })` | `template`; reemplaza todos los insumos |
| `removeTemplate(id)` | `true` |

- `template`: `{ id, name, name_key, suggested_price, created_at, updated_at, items: [{ product_id, product_name, product_unit, quantity }] }`.
- `suggested_price` vacío o ausente se guarda como `null`.
- `updateTemplate` reemplaza todo: sin `items`, el frecuente queda sin insumos, y sin `suggested_price`, sin precio. La interfaz envía siempre los dos.
- Mantiene la invariante de nombres de la spec §5.4.

### C13 — Reportes combinados (dueño: bloque 6)

`backend/modules/reports/reportsService.js`:

```js
getSummary({ from, to }) // →
{
  procedures: { count, courtesy_count, courtesy_cost, revenue, cost, profit, average_ticket, missing_cost_count },
  sales: { count, revenue, cost, profit, missing_cost_count },
  total: { revenue, cost, profit, margin, missing_cost_count }
}
```

- Llama a `proceduresService.getSummary` y a `salesService.getSummary`, y suma en JavaScript. `total.margin` es `null` si los ingresos son 0.
- `salesService.getSummary` (bloque 4) añade `missing_cost_count` y conserva sus demás campos. `sales_count` se expone aquí como `sales.count`.

### C14 — Origen de los movimientos (dueño: bloque 6)

- `reportsService.getMovementHistoryPage(options)` y `getRecentMovements()` devuelven lo mismo que las funciones de `inventory`, y cada movimiento añade `origin`:
  - `{ type: 'procedure', id, name }`
  - `{ type: 'sale', id, name: null }`
  - `null` si es un registro manual
- El origen se resuelve con una consulta por página, no una por fila.

### C15 — IPC y servicios del renderer (dueño: bloque 6)

- `window.api.procedures`, `window.api.procedures.templates` y `window.api.reports`, con los canales de la spec §7.3. Funciones explícitas y `handleResult` en todos.
- `src/services/proceduresService.js`: `create`, `cancel`, `getPage`, `getItems`, `getTop`, `getSupplyUsage`.
- `src/services/procedureTemplatesService.js`: `list`, `create`, `update`, `remove`.
- `src/services/reportsService.js`: `getSummary`.
- `inventory:movements:getPage` e `inventory:dashboard:getRecentMovements` conservan su nombre y pasan a usar C14.

### C16 — Utilidades y piezas de UI (dueños: bloques 2 y 11)

**Bloque 2**

- `backend/shared/text.js` y `src/utils/text.js` exportan la misma `nameKey(value)` (spec §5.4). Son dos archivos porque el renderer no importa de `backend/`; una prueba exige que den el mismo resultado.
- `backend/shared/normalize.js` exporta `MAX_QUANTITY`, `MAX_AMOUNT`, `todayLocalIso()`, `normalizePage({ limit, offset })`, `normalizePositiveQuantity(value, label)`, `normalizeNonNegativeAmount(value, label)`, `normalizeDateRange({ from, to })` y `normalizeReportLimit(value)`, con los mensajes y límites actuales de `salesService.js`.
- `src/utils/format.js` añade `formatQuantity(value, unit)`: `30 mL` con `mL` y `30` con `unidad` o sin unidad.
- `src/utils/units.js` exporta `UNIT_OPTIONS = [{ value, label }]`.
- `src/utils/cost.js` exporta `unitCostFromPack(packCost, packUnits)` (spec §3.3). Devuelve `null` si los datos no son válidos.
- `src/components/SectionTabs.jsx`: `<SectionTabs label tabs={[{ key, label }]} activeKey onSelect />`.

**Bloque 11**

- `src/utils/supplyLines.js`: `emptySupplyLine()`, `linesFromItems(items)`, `toSupplyItems(lines)` y `linesCost(lines, products)`. Una línea es `{ key, product_id, quantity }`, con los dos valores como texto.
- `src/components/SupplyLines.jsx`: `<SupplyLines products lines onChange disabled showStock showCost />`. No ofrece un producto que ya está en otra línea.
- `src/hooks/useProcedureTemplates.js`: `{ templates, loading, submitting, error, successMessage, createTemplate, updateTemplate, removeTemplate, refresh }`.

---

## Ola 0 — Preparación (carpeta principal, sin worktree)

### [x] 0. Exclusiones y rutas compartidas

- **Archivos:** `.gitignore`, `electron-builder.yml`.
- **Agente:** usuario o coordinador.
- **Tareas:**
  - [x] Archivar el roadmap anterior en `ROADMAP_v0.1.0.md`.
  - [x] Excluir `PROCEDIMIENTOS_SPEC.md` y `ROADMAP_v0.1.0.md` en `.gitignore` y `electron-builder.yml`. Commit `cbf8267`.
  - [x] Revisar la spec y este roadmap.
  - [x] En Orca, añadir `PROCEDIMIENTOS_SPEC.md` y `ROADMAP_v0.1.0.md` a las rutas compartidas del repositorio.
  - [x] Hacer commit de los dos archivos en `main`. Los worktrees salen de `main`: sin este commit, verían los documentos enlazados como archivos sin rastrear.
- **Verificación:** `git status` limpio. En un worktree nuevo, `ls PROCEDIMIENTOS_SPEC.md ROADMAP.md AGENTS.md` los encuentra y `git status` está limpio.

---

## Ola 1 — Fundación (en paralelo)

### [x] 1. Esquema v3 y copia previa

- **Worktree:** `inv-schema-v3` · rama `feat/schema-v3`
- **Archivos:**
  - Existentes: `backend/database/database.js`, `backend/backup/backupService.js`, `electron/main.js`, `test/database.test.mjs`, `test/backup.test.mjs`, `test/restore.test.mjs`.
  - Nuevos: `test/helpers/v2Db.mjs`, `test/migration-v3.test.mjs`.
- **Agente:** Claude Code · Opus · alto. Puede tocar datos reales de la doctora.
- **Contratos que define:** C8 y C9. **Usa:** C1, C4 y C5.
- **Tareas:**
  - [x] Añadir la migración 3 y subir `CURRENT_SCHEMA_VERSION`. No modificar las migraciones 1 y 2.
  - [x] Implementar `backupBeforeMigration` y llamarla en `main.js` según C9. El diálogo de la copia previa usa los textos de la spec §6.2 y es distinto del actual «No se pudo abrir la base de datos».
  - [x] `v2Db.mjs`: crear una BD v2 con el DDL **literal** de v0.1.0, sin importar `migrations`. Datos: al menos 5 productos (uno con precio 0 y otro con costo 0), entradas, salidas manuales y 3 ventas, una de ellas de varias líneas.
  - [x] Actualizar `database.test.mjs`: la versión 2 y la lista `V2_TABLES` están escritas a mano.
- **Verificación:**
  - `npm test` cubre los casos de la spec §6.5 y además:
    - Un backup v2 se restaura y queda en v3; el archivo de origen no cambia.
    - Se rechaza un archivo con `user_version = 4`.
    - Con 32 backups, la rotación no borra `premigracion_v2_*.db` y `listBackups()` no lo muestra.
    - Una BD inexistente, vacía o en v3 devuelve `{ created: false }`.
  - `grep -rn "from 'electron'" backend/` no devuelve nada.
  - Prueba manual con una BD de v0.1.0 (ficticia):
    1. **Antes de tocar el código**, ejecutar `npm run seed:dev` en el worktree: `main` todavía crea la BD con el esquema v2 de v0.1.0.
    2. `npm run start`: la app abre con 15 productos y 60 ventas, y existe `backups/premigracion_v2_*.db`.
    3. Al abrir otra vez, no se crea una segunda copia previa.
    4. Con una BD v2 y la carpeta de backups inutilizable (p. ej., `backups` como archivo), aparece el diálogo en español y la BD sigue en v2.

### [x] 2. Utilidades compartidas

- **Worktree:** `inv-shared-utils` · rama `feat/shared-utils`
- **Archivos:**
  - Existentes: `src/utils/format.js`.
  - Nuevos: `backend/shared/text.js`, `backend/shared/normalize.js`, `src/utils/text.js`, `src/utils/units.js`, `src/utils/cost.js`, `src/components/SectionTabs.jsx`, `test/shared-utils.test.mjs`.
- **Agente:** Antigravity · Helio · medio.
- **Contrato que define:** C16 (parte del bloque 2). **Usa:** C2.
- **Tareas:**
  - [x] Crear las utilidades de C16. No cambiar `salesService.js` ni `inventoryService.js`.
  - [x] `SectionTabs` según la spec §8.1. Queda sin uso hasta el bloque 8.
- **Verificación:** `npm test`:
  - Las dos `nameKey` dan lo mismo para «Sueroterapia», « SUERO  terapia », «Valoración», «VALORACION» y «Uña».
  - `unitCostFromPack`: `(35000, 10) → 3500`, `(35000, 30) → 1167`, `(4500, 1000) → 5`, `(100, 1000) → 1`, `(0, 10) → 0`, `(100, 0) → null`.
  - `formatQuantity(1500, 'mL')` → `1.500 mL`.
  - `normalize.js` rechaza `1.5`, `''`, el tope + 1 y `from > to`.

---

## Ola 2 — Reglas de dominio en el backend (en paralelo)

Las pruebas usan `test/helpers/tempDb.mjs` sin modificarlo.

### [x] 3. Productos: unidad y venta suelta

- **Worktree:** `inv-product-units` · rama `feat/product-units`
- **Archivos:** `backend/modules/inventory/inventoryService.js`, `productRepository.js`, `movementRepository.js` y `dashboardService.js` (misma carpeta), `test/inventory.test.mjs`, `test/pagination.test.mjs`.
- **Agente:** Antigravity · Neon · medio.
- **Contrato que define:** C10. **Usa:** C2, C3, C6 y C8.
- **Tareas:**
  - [x] Aplicar C10 y las reglas de la spec §3.
- **Verificación:** `npm test`:
  - Crear sin los campos nuevos da `unidad` y `1`. Se rechaza `unit = 'litros'`.
  - No se puede cambiar la unidad con existencias ni con movimientos; sí con cantidad 0 y sin movimientos.
  - Con `is_sellable = 0` y `sale_price = 5000`, se guarda `0`.
  - Un producto que está en `procedure_template_items` (insertado con SQL) no se elimina y da un `ValidationError`.
  - `PRODUCT_UNITS` coincide con los valores de `UNIT_OPTIONS`.

### [x] 4. Ventas directas

- **Worktree:** `inv-sales-direct` · rama `feat/sales-direct`
- **Archivos:** `backend/modules/sales/salesService.js`, `backend/modules/sales/salesRepository.js`, `test/sales.test.mjs`.
- **Agente:** Antigravity · Neon · medio.
- **Usa:** C8 y C13. **No edita** `inventory`: en este worktree, las pruebas marcan `is_sellable = 0` con SQL.
- **Tareas:**
  - [x] `createSale` rechaza productos con `is_sellable = 0`, sin guardar nada: «"X" no se vende suelto. Regístralo en un procedimiento o cambia esta opción en Productos.»
  - [x] Las líneas de venta incluyen `product_unit`.
  - [x] `getSummary` añade `missing_cost_count`: ventas con alguna línea de `unit_cost = 0`.
- **Verificación:** `npm test`:
  - Una venta de 2 líneas con un producto no vendible en la segunda se revierte entera.
  - Una venta antigua de un producto que después dejó de venderse suelto se puede anular.
  - Los `deepEqual` de `getSummary` incluyen el campo nuevo.

### [x] 5. Procedimientos y procedimientos frecuentes

- **Worktree:** `inv-procedures-api` · rama `feat/procedures-api`
- **Archivos (todos nuevos):** `backend/modules/procedures/proceduresRepository.js`, `proceduresService.js`, `templatesRepository.js` y `templatesService.js` (misma carpeta), `test/procedures.test.mjs`, `test/procedure-templates.test.mjs`.
- **Agente:** Claude Code · Opus · medio. Es el núcleo de la versión: descuenta stock, borra movimientos y define la matemática.
- **Contratos que define:** C11 y C12. **Usa:** C2, C6, C8 y C16.
- **Tareas:**
  - [x] Registro, anulación, consultas y cálculos de la spec §5.
  - [x] Procedimientos frecuentes e invariante de nombres (§5.4 y §5.5).
- **Verificación:** `npm test`:
  - El **ejemplo de referencia** de la spec §5.2 da exactamente sus cifras, incluido el ticket promedio de 76.667.
  - Con 3 insumos, si el tercero no tiene stock, no cambia nada: stock, movimientos, procedimientos ni frecuentes (también con `save_as_template`).
  - 0 insumos se acepta; precio vacío se rechaza; precio 0 se acepta y cuenta como cortesía; un producto repetido se rechaza.
  - Anular devuelve el stock y borra solo sus movimientos.
  - Cambiar `cost_price` después no altera un procedimiento registrado.
  - «SUERO terapia» adopta el nombre «Sueroterapia» si ya existe. Renombrar un frecuente actualiza el historial y los reportes siguen en una sola fila. Eliminarlo no cambia el historial.
  - `margin` es `null` si solo hay cortesías.

---

## Ola 3 — Reportes, IPC y datos de prueba (en paralelo)

### [x] 6. Reportes combinados, origen e IPC

- **Worktree:** `inv-reports-ipc` · rama `feat/reports-ipc`
- **Archivos:**
  - Existentes: `electron/preload.js`, `electron/ipc/index.js`, `electron/ipc/inventory/movementHandlers.js`, `electron/ipc/inventory/dashboardHandlers.js`.
  - Nuevos: `backend/modules/reports/reportsService.js`, `backend/modules/reports/movementOriginRepository.js`, `electron/ipc/procedures/procedureHandlers.js`, `electron/ipc/reports/reportsHandlers.js`, `src/services/proceduresService.js`, `src/services/procedureTemplatesService.js`, `src/services/reportsService.js`, `test/reports.test.mjs`.
- **Agente:** Claude Code · Sonnet · medio. Amplía la superficie del preload.
- **Contratos que define:** C13, C14 y C15. **Usa:** C10, C11 y C12.
- **Tareas:**
  - [x] Implementar C13 y C14 en `backend/modules/reports/`.
  - [x] Handlers, preload y servicios del renderer según C15. No quitar todavía `sales:getSummary`.
- **Verificación:**
  - `npm test`: el ejemplo de la spec §5.2 con la venta añadida da ingresos 280.000, costo 41.000 y ganancia 239.000. Una página con salidas de procedimiento, de venta y manuales devuelve cada origen correcto.
  - `grep -rn "modules/\(sales\|procedures\|reports\)" backend/modules/inventory` y `grep -rn "modules/sales\|\.\./sales" backend/modules/procedures` no devuelven nada.
  - `npm run build`. Con `npm run start`, en DevTools: `await window.api.procedures.create({ name: 'Prueba', price: 1000, items: [] })` devuelve `success: true`, y `await window.api.reports.getSummary({})` lo incluye. Las pantallas actuales siguen funcionando.

### [x] 7. Datos de prueba

- **Worktree:** `inv-seed-v2` · rama `chore/seed-procedures`
- **Archivos:** `scripts/seed-dev-db.mjs`.
- **Agente:** OpenCode.
- **Usa:** C10, C11 y C12, llamando a los servicios.
- **Tareas:**
  - [x] Conservar los 15 productos, 100 movimientos directos y 60 ventas actuales.
  - [x] Añadir 5 insumos que no se venden sueltos, dos de ellos en `mL` y uno con costo 0. Cada uno recibe su stock con **una** entrada y termina por encima de su mínimo.
  - [x] Añadir 3 procedimientos frecuentes ficticios: uno de 3 insumos, uno de 2 (incluye el de costo 0) y «Valoración», sin insumos.
  - [x] Registrar 30 procedimientos en los últimos 30 días: 20 del primero, 5 del segundo y 5 valoraciones. **3** de los 20 primeros son cortesías.
- **Verificación:**
  - `npm run seed:dev -- --force` termina sin errores, y repetirlo sin `--force` se niega.
  - Estos totales, consultados con `node scripts/electron-node.mjs -e "…"`:

    | Productos | Movimientos | Ventas | Procedimientos | Cortesías | Con costo faltante | Frecuentes | Stock bajo |
    |---|---|---|---|---|---|---|---|
    | 20 | 235 | 60 | 30 | 3 | 5 | 3 | 3 |

    Los movimientos son 100 + 5 entradas nuevas + 60 de ventas + 70 de procedimientos (20 × 3 + 5 × 2).

---

## Ola 4 — Estructura y pantallas existentes (en paralelo)

Desde esta ola, la prueba manual es `npm run seed:dev -- --force && npm run dev` en el worktree, con la ventana a **1000×700**. Ningún bloque de las Olas 4 y 5 cambia `electron/`, `backend/` ni `src/services/`. Los hooks siguen C7.

### [x] 8. «Procedimientos y ventas»: navegación y vistas

- **Worktree:** `inv-ui-shell` · rama `feat/ui-sales-shell`
- **Archivos:**
  - Existentes: `src/pages/Sales.jsx`, `src/navigation/routes.js`, `src/navigation/NavBar.jsx`, `src/navigation/NavIcon.jsx`.
  - Nuevos: `src/pages/sales/ProceduresView.jsx`, `DirectSalesView.jsx`, `TemplatesView.jsx` y `ReportsView.jsx` (misma carpeta).
- **Agente:** OpenCode.
- **Usa:** C16 (`SectionTabs`).
- **Tareas:**
  - [x] Renombrar la sección y ajustar los anchos del menú (spec §8.1).
  - [x] `Sales.jsx` queda solo con la cabecera, `SectionTabs` y la vista activa. Mover sin cambios de comportamiento el formulario y el historial a `DirectSalesView`, y los reportes a `ReportsView`.
  - [x] `ProceduresView` y `TemplatesView` son provisionales, con un texto simple. Los completan los bloques 12 y 13.
- **Verificación:** `npm run build`. Revisión visual con capturas a **1000px** (sin iconos) y a **1140px o más** (con iconos), además de 1100 y 1280px: «Procedimientos y ventas» no se parte en dos líneas y la cabecera no se desborda ni se desplaza. Registrar y anular una venta y filtrar reportes funciona igual que antes.

### [x] 9. Productos

- **Worktree:** `inv-ui-products-v2` · rama `feat/ui-product-units`
- **Archivos:** `src/pages/Products.jsx`, `src/components/ProductForm.jsx`, `src/components/ProductTable.jsx`.
- **Agente:** Antigravity · Helio · medio. Un error en la unidad o el costo falsea el stock y la ganancia.
- **Usa:** C10 y C16.
- **Tareas:**
  - [x] Formulario y tabla según la spec §8.6, con «Calcular desde el frasco».
- **Verificación:** prueba manual:
  - Crear un producto en `mL` con frasco de $35.000 y 30 mL guarda $1.167 por mL y muestra el redondeo.
  - Un producto nuevo empieza sin «También se vende suelto», y la tabla muestra «Solo procedimientos».
  - Uno vendible a $0 muestra `$0`.
  - Con existencias, la unidad aparece como texto fijo.

### [x] 10. Movimientos y Dashboard

- **Worktree:** `inv-ui-movements-v2` · rama `feat/ui-movement-origin`
- **Archivos:** `src/pages/Movements.jsx`, `src/pages/Dashboard.jsx`, `src/components/MovementForm.jsx`, `src/components/MovementHistoryTable.jsx`, `src/components/LowStockTable.jsx`, `src/hooks/useMovements.js`, `src/hooks/useDashboard.js`.
- **Agente:** OpenCode.
- **Usa:** C10, C13, C14 y C16.
- **Tareas:**
  - [x] Origen y unidades según la spec §8.7.
  - [x] `useDashboard` toma `todayRevenue` y `totalProfit` de `reportsService.getSummary` (`total.revenue` de hoy y `total.profit` de todo el historial).
- **Verificación:** prueba manual:
  - Con datos de prueba, Movimientos muestra 235 movimientos y se distinguen «Procedimiento: …», «Venta de productos» y los manuales.
  - «Ganancia total» coincide con el total de Reportes calculado por `window.api.reports.getSummary({})`.
  - `grep -n "salesService" src/hooks/useDashboard.js` no devuelve nada.
  - A 1000px, «Últimos movimientos» no se desplaza en horizontal.

### [x] 11. Piezas comunes de procedimientos

- **Worktree:** `inv-ui-supplies` · rama `feat/ui-supply-lines`
- **Archivos (todos nuevos):** `src/utils/supplyLines.js`, `src/components/SupplyLines.jsx`, `src/hooks/useProcedureTemplates.js`, `test/supply-lines.test.mjs`.
- **Agente:** Antigravity · Helio · medio.
- **Contrato que define:** C16 (parte del bloque 11). **Usa:** C12 y C15.
- **Tareas:**
  - [x] Implementar C16 con los avisos por línea de la spec §8.2.
- **Verificación:** `npm test`: `toSupplyItems` descarta líneas vacías y devuelve enteros; `linesCost` suma bien con productos en `mL`, y `linesFromItems` conserva las cantidades. `npm run build`. La prueba visual se hace en los bloques 12 y 13.

---

## Ola 5 — Vistas de «Procedimientos y ventas» (en paralelo)

### [x] 12. Registrar y consultar procedimientos

- **Worktree:** `inv-ui-procedures` · rama `feat/ui-procedures`
- **Archivos:**
  - Existentes: `src/pages/sales/ProceduresView.jsx`.
  - Nuevos: `src/components/ProcedureForm.jsx`, `src/components/ProcedureHistoryTable.jsx`, `src/hooks/useProcedures.js`.
- **Agente:** Antigravity · Neon · medio. Es la pantalla principal de la versión.
- **Usa:** C11, C12, C15 y C16.
- **Tareas:**
  - [x] Formulario e historial según la spec §8.2.
- **Verificación:** prueba manual:
  - Escribir «suero  TERAPIA» reconoce el frecuente y carga sus insumos. Si ya se editaron, no se sobrescriben y aparece «Cargar insumos habituales».
  - Registrar con insumos ajustados descuenta esas cantidades y no cambia el frecuente.
  - Registrar una valoración sin insumos y una cortesía funciona, también sin ningún producto en la BD.
  - Pedir más stock del que hay muestra el error y no borra lo escrito.
  - Un insumo sin costo avisa y permite guardar.
  - Anular devuelve el stock.
  - Con «Guardar como procedimiento frecuente», aparece después en las sugerencias.
  - El precio sugerido rellena «Precio cobrado» y se puede cambiar. Cambiarlo después en el frecuente no altera los procedimientos registrados.

### [x] 13. Procedimientos frecuentes

- **Worktree:** `inv-ui-templates` · rama `feat/ui-templates`
- **Archivos:**
  - Existentes: `src/pages/sales/TemplatesView.jsx`.
  - Nuevos: `src/components/TemplateForm.jsx`, `src/components/TemplateTable.jsx`.
- **Agente:** Antigravity · Helio · medio.
- **Usa:** C12 y C16, sin modificar `useProcedureTemplates`.
- **Tareas:**
  - [x] Lista, formulario y eliminación según la spec §8.4.
- **Verificación:** prueba manual:
  - Crear, editar y eliminar funciona. Editar A y después B muestra los datos de B.
  - Un nombre que solo cambia en mayúsculas, tildes o espacios muestra el error de duplicado.
  - El precio vacío se muestra como «—» y `0` como `$0`.
  - Al editar el nombre se ve el aviso «El nombre también cambiará en los procedimientos ya registrados.», y al guardar cambia en el historial.

### [x] 14. Reportes

- **Worktree:** `inv-ui-reports` · rama `feat/ui-reports`
- **Archivos:**
  - Existentes: `src/pages/sales/ReportsView.jsx`, `src/components/SalesReports.jsx` (borrar), `src/hooks/useSalesReports.js` (borrar).
  - Nuevos: `src/hooks/useReports.js`, `src/components/ReportSummary.jsx`, `src/components/ReportRankings.jsx`.
- **Agente:** Antigravity · Helio · medio. Presenta las cifras que la doctora usa para decidir.
- **Usa:** C11, C13 y C15.
- **Tareas:**
  - [x] Vista según la spec §8.5. Ante un error, no mostrar cifras del rango anterior.
- **Verificación:** prueba manual con datos de prueba:
  - 30 procedimientos, 3 cortesías, 60 ventas y 5 procedimientos con costo faltante.
  - Procedimientos + Ventas = Total en cada columna del desglose.
  - Un rango sin registros muestra «—» en ticket promedio y margen.
  - `Desde` posterior a `Hasta` muestra el error.
  - `grep -rn "useSalesReports\|SalesReports" src` no devuelve nada.

### [x] 15. Venta de productos

- **Worktree:** `inv-ui-direct-sales` · rama `feat/ui-direct-sales`
- **Archivos:** `src/pages/sales/DirectSalesView.jsx`, `src/components/SaleForm.jsx`, `src/components/SalesHistoryTable.jsx`, `src/hooks/useSales.js`.
- **Agente:** OpenCode.
- **Usa:** C10 y C16.
- **Tareas:**
  - [x] Cambios de la spec §8.3.
- **Verificación:** prueba manual: los insumos de `seed:dev` no aparecen en la lista. Una línea a $0 avisa y se puede guardar. Sin productos vendibles, se explica cómo marcarlos. Anular funciona.

**Al cerrar la Ola 5 (carpeta principal):** `npm test`, `npx eslint .` y `npm run build`. Recorrer las cuatro vistas y comprobar que Dashboard, Reportes y los historiales dan los mismos totales. Repetir la revisión visual de la cabecera a 1000px y a 1140px o más (bloque 8).

---

## Ola 6 — Limpieza y documentación (en paralelo)

### [x] 16. Quitar `sales:getSummary` del IPC

- **Worktree:** `inv-ipc-cleanup` · rama `chore/ipc-cleanup`
- **Archivos:** `electron/preload.js`, `electron/ipc/sales/salesHandlers.js`, `src/services/salesService.js`.
- **Agente:** Claude Code · Sonnet · bajo.
- **Tareas:**
  - [x] Quitar el canal en las tres capas. Conservar `salesService.getSummary` del backend: lo usa `reportsService`.
- **Verificación:** `grep -rn "sales:getSummary\|sales.getSummary" src electron` no devuelve nada; `npm test`; `npm run build`; Dashboard y Reportes cargan.

### [x] 17. Manual y README

- **Worktree:** `inv-docs-v2` · rama `docs/procedures`
- **Archivos:** `MANUAL_USUARIO.md`, `README.md`.
- **Agente:** OpenCode.
- **Tareas:**
  - [x] **Manual:**
    - Las cinco secciones y las cuatro vistas.
    - Registrar y anular procedimientos, cortesías y valoraciones sin insumos.
    - Crear procedimientos frecuentes.
    - Unidades: lo que se gasta entero se registra por `unidad`, y `mL` se reserva para frascos compartidos entre varias dosis, porque el costo por mL se redondea al peso (mínimo $1). También sobrantes y cómo pasar a mL un producto anterior (spec §3.2 a §3.4).
    - Que renombrar un procedimiento frecuente también cambia el nombre en el historial.
    - «También se vende suelto», costos faltantes y qué incluye la ganancia.
    - La copia previa a la actualización.
    - El nombre del instalador `0.2.0`.
  - [x] **README:** dominios `procedures` y `reports`, copia previa, guía de rollback (spec §6.4) y cifras de `seed:dev`.
- **Verificación:** cada botón y pantalla que nombra el manual existe en `src/` (`grep`). Seguirlo paso a paso con `npm run start`.

### [x] 19. Mensajes de resultado siempre a la vista

Añadido al cerrar la Ola 5. Los mensajes de éxito y de error salen al principio de la página: al guardar un formulario largo o al anular desde el historial quedan fuera de la ventana, parece que el botón no hizo nada y se puede registrar dos veces.

- **Worktree:** `inv-ui-messages` · rama `fix/visible-messages`
- **Archivos:** `src/components/Alert.jsx`, `src/components/TemplateForm.jsx`, `src/pages/Products.jsx`, `src/pages/Movements.jsx`, `src/pages/Backup.jsx`, `src/pages/sales/ProceduresView.jsx`, `src/pages/sales/DirectSalesView.jsx`, `src/pages/sales/TemplatesView.jsx`.
- **Agente:** OpenCode.
- **Tareas:**
  - [x] `Alert` acepta una opción para desplazar la página hasta el mensaje cuando aparece y no se ve, sin quedar bajo la cabecera fija y sin mover el foco.
  - [x] Usarla solo en los mensajes que responden a una acción (guardar, anular, eliminar, copiar, restaurar). No en avisos informativos, como los costos faltantes de Reportes.
- **Verificación:** con la página bajada a 1000×700, guardar con error, guardar bien, anular y eliminar dejan el mensaje a la vista en las seis pantallas. Repetir el mismo error lo vuelve a mostrar. Abrir una pantalla o Reportes no desplaza la página.

---

## Ola 7 — Auditoría final

### [x] 18. Auditoría de seguridad e integridad

- **Worktree:** `inv-audit-v2` · rama `docs/audit-v0.2.0`
- **Archivos:** `AUDIT.md` (sección 7 nueva). Este bloque es el único que lo edita, en su rama y con commit (el documento está en git mientras dura v0.2.0). No corrige código.
- **Agente:** Claude Code · Opus · medio.
- **Tareas:**
  - [x] Revisar `git diff v0.1.0..main` con estas preguntas:
    - ¿Puede perderse algún dato de una BD v2 al actualizar, también si falla la copia o la migración?
    - ¿Hay algún camino que migre sin copia previa?
    - ¿Queda algún `JOIN` que multiplique el precio de un procedimiento?
    - ¿Pueden quedar stock, movimientos y procedimientos desalineados al registrar o anular?
    - ¿Expone `preload.js` solo funciones explícitas?
    - ¿Coinciden los totales entre Dashboard, Reportes e historiales?
    - ¿Se muestra la aclaración en todos los totales de ganancia?
    - ¿Hay procedimientos de ejemplo en el código de producción?
  - [x] Comprobar C8–C16 y que C1–C7 siguen en vigor.
  - [x] Convertir cada hallazgo en un bloque nuevo de este roadmap.
- **Verificación:** `npm test`; `npx eslint .`; cada pregunta tiene una respuesta con archivo y línea.

---

## Ola 8 — Correcciones de la auditoría

Salen de `AUDIT.md` §7.3 (hallazgos V1 a V7). Ninguno bloquea la entrega. Aquí se agrupan en tres bloques sin archivos en común: esta numeración sustituye a la que propone `AUDIT.md`. V6 queda en «Decisiones pendientes».

### [x] 20. Copias que no se pierden ni se acumulan (V1 y V4)

- **Worktree:** `inv-backup-safety` · rama `fix/backup-safety`
- **Archivos:** `backend/backup/backupService.js`, `test/restore.test.mjs`, `test/migration-v3.test.mjs`, `MANUAL_USUARIO.md` (solo la sección de copias).
- **Usa:** C4, C5 y C9, sin cambiar sus firmas.
- **Agente:** Claude Code · Opus · medio.
- **Tareas:**
  - [x] Al restaurar, no rotar hasta haber reemplazado la BD, y conservar siempre la copia elegida. Si la restauración falla, no se borra ninguna copia.
  - [x] La copia previa a la migración se escribe con un nombre temporal y se renombra solo después de verificarla. Se limpian los temporales de intentos anteriores; nunca una copia ya verificada.
  - [x] Manual: si la actualización falla, cada intento crea otra copia previa; si hay varias, elegir la más reciente.
- **Verificación:** con 30 copias, restaurar la más antigua la conserva, tanto si termina bien como si falla el reemplazo; la siguiente copia normal vuelve a dejar 30. Una copia previa interrumpida no deja ningún `premigracion_*.db`, y el arranque siguiente limpia el temporal.

### [x] 21. Fecha de hoy al cambiar el día (V2)

- **Worktree:** `inv-today-date` · rama `fix/today-date`
- **Archivos:** `src/hooks/useToday.js` (nuevo), `src/components/ProcedureForm.jsx`, `src/components/SaleForm.jsx`, `src/hooks/useDashboard.js`.
- **Usa:** C7.
- **Agente:** Claude Code · Sonnet · medio.
- **Tareas:**
  - [x] Detectar el cambio de día con la app abierta, al recuperar el foco y con un temporizador.
  - [x] Si nadie tocó la fecha del formulario, pasa a hoy; si se eligió a mano, se respeta. El resto de lo escrito no cambia.
  - [x] El Dashboard se recarga al cambiar el día.
- **Verificación:** en la app, con el reloj de la ventana simulado: la fecha sin tocar pasa a hoy, la elegida se conserva y «Ingreso de hoy» se actualiza.

### [x] 22. Reportes completos y avisos de unidad (V3, V5 y V7)

- **Worktree:** `inv-reports-units` · rama `fix/reports-units`
- **Archivos:** `src/hooks/useReports.js`, `src/components/ReportRankings.jsx`, `src/components/ProductForm.jsx`, `backend/modules/sales/salesRepository.js`, `test/sales.test.mjs`.
- **Usa:** C11 y C13. `getTopProducts` añade `product_unit`.
- **Agente:** OpenCode.
- **Tareas:**
  - [x] Las tres tablas de Reportes piden `limit: 100` e indican «Se muestran los primeros 100» al llegar a ese número.
  - [x] «Productos vendidos» muestra la unidad con `formatQuantity`.
  - [x] Al cambiar la unidad de un producto existente, avisar: «Si este producto está en un procedimiento frecuente, revisa allí la cantidad.» No sale al crear un producto. No se bloquea en el servicio (spec §7.1).
- **Verificación:** con 12 procedimientos distintos salen las 12 filas y su suma coincide con el desglose; un producto vendido en mL muestra «30 mL»; el aviso aparece solo al cambiar la unidad.

---

## Cierre (carpeta principal)

- [x] Corregir los hallazgos de la Ola 7 que bloqueen la entrega (ninguno bloquea; los que se corrigen están en la Ola 8).
- [x] **Documentos compartidos:**
  - `AGENTS.md`: dominios `procedures` y `reports`, `src/pages/sales/`, componentes, hooks y utilidades nuevos, cifras de `seed:dev`, `PROCEDIMIENTOS_SPEC.md` y `ROADMAP_v0.1.0.md`.
  - `PRODUCT.md`: procedimientos dentro del alcance, reglas y terminología.
  - `DESIGN.md`: `SectionTabs` y el ancho de 1140px.
  - `VENTAS_SPEC.md`: aviso inicial que remite a `PROCEDIMIENTOS_SPEC.md`.
- [x] **Versión:** `npm version 0.2.0 --no-git-tag-version` (cambia `package.json` y `package-lock.json`) y commit. En `README.md`, quitar los tres avisos de que 0.2.0 está en desarrollo (introducción, §11 y §13).
- [x] `npm test`, `npx eslint .`, `npm run build` y `npm run build:win`.
- [x] **Empaquetado:** `npx asar list dist/win-unpacked/resources/app.asar | grep -v node_modules | grep -Ei '\.md$|test|scripts|data|backups'` no devuelve nada.
- [x] **App empaquetada sin instalar** (`dist/win-unpacked`, con perfiles temporales): arranca vacía sin `premigracion_*`; actualiza una BD v2 sintética con su copia previa y las mismas filas; restaura una copia y se reinicia sola; si no puede crear la copia previa, muestra el aviso y no migra.
- [x] **Instalación en Windows.** El usuario instaló la v0.2.0 sobre su v0.1.0 con productos ya cargados: los datos se conservaron y se creó `premigracion_v2_*` (2026-12-25). El `app.asar` instalado es idéntico al del instalador final. El arranque sin datos, registrar y anular, y restaurar una copia se probaron en la app empaquetada (punto anterior). No se probó reinstalar la v0.2.0 encima de sí misma.
- La migración `v2 → v3` queda cubierta por las pruebas automáticas con BD sintética (bloque 1). **No** se ensaya el rollback con el instalador de v0.1.0.
- [x] Recorrer `MANUAL_USUARIO.md`: se siguió en la app compilada en el bloque 17. No se repitió en la app instalada.
- [ ] Tag `v0.2.0` y release con el instalador, cuando el usuario lo apruebe.
- [ ] Marcar este roadmap como cerrado.
- [ ] **Volver a ignorar los documentos de trabajo:** devolver sus 10 rutas a `.gitignore` (están en el commit `cbf8267`), `git rm --cached` de cada una y commit. Actualizar la nota de `AGENTS.md`. Seguirán en el historial de git.

## Decisiones pendientes (no bloquean)

- **Más unidades** (`g`, `tableta`…): se añaden en `PRODUCT_UNITS` y `UNIT_OPTIONS`, sin migración.
- **Validación más estricta en inventario y ventas** (`AUDIT.md`, V6): limitar el largo de nombre y categoría y rechazar tipos no válidos con un mensaje claro. Ninguna entrada probada descuadra los datos.
- **Procedimientos con fecha futura:** se aceptan, igual que las ventas en v0.1.0.

## Fuera de alcance

- Todo lo que lista la spec §1.
- Pasar `salesService.js` e `inventoryService.js` a `backend/shared/normalize.js`: sus validaciones funcionan y tienen pruebas.
- Archivar productos (`archived`, `is_active`). Un producto antiguo que se pase a mL queda en 0 y sigue saliendo en «stock bajo» (spec §3.2).
- Dependencias nuevas, `"type": "module"` y actualizaciones automáticas.
