# Procedimientos (v0.2.0)

## Especificación funcional y técnica (complementa PROYECT_SPEC.md y VENTAS_SPEC.md)

Este documento define el dominio **`procedures`** y los cambios de v0.2.0 en productos, ventas, movimientos, reportes, Dashboard y migraciones. El reparto del trabajo y los contratos entre bloques están en `ROADMAP.md`.

**Precedencia:** donde este documento contradiga a `VENTAS_SPEC.md`, `PRODUCT.md` o `DESIGN.md`, manda este. En concreto, reemplaza:

- `VENTAS_SPEC.md` §1 y `PRODUCT.md`, que dejaban fuera los servicios médicos.
- `VENTAS_SPEC.md` §5 y §6, en lo que toca a los totales, al Dashboard y a la pestaña «Ventas».
- `DESIGN.md`, en el ancho desde el que aparecen los iconos del menú (§8.1).

---

# 1. Alcance

La doctora cobra por **procedimiento**, no por insumo. Registra «Sueroterapia», indica qué insumos gastó y escribe el precio total cobrado. Los insumos se descuentan del stock y no llevan precio individual.

**Incluido**

- Registrar un procedimiento con cero o más insumos, consultarlo y anularlo.
- Procedimientos frecuentes: un catálogo que **crea y edita la doctora**, con sus insumos habituales.
- Venta directa de productos, igual que en v0.1.0.
- Unidad visible por producto (`unidad` o `mL`).
- Productos que no se venden sueltos.
- Reportes y Dashboard con los totales de procedimientos y ventas.
- Origen de cada salida en los movimientos.
- Copia automática antes de migrar la base de datos.

**Fuera de alcance**

- Datos del paciente, medios de pago, descuentos y folios.
- Editar un procedimiento registrado: se anula y se registra de nuevo.
- Cantidades decimales.
- Honorarios y otros gastos en la ganancia.
- Convertir la unidad de un producto con historial (§3.2).
- Archivar productos: v0.2.0 no añade `archived`, `is_active` ni nada equivalente.
- Exportar reportes.

---

# 2. Vocabulario

| Término | Significado |
|---|---|
| **Procedimiento** | Registro de algo que se hizo y se cobró: nombre, fecha, precio total e insumos usados. |
| **Insumo** | Producto del inventario usado en un procedimiento. No es una entidad aparte. |
| **Procedimiento frecuente** | Plantilla de la doctora: nombre, precio sugerido opcional e insumos habituales. En el código, `template`. |
| **Venta de productos** | Venta directa de v0.1.0 (`sales`), con precio por línea. |
| **Cortesía** | Procedimiento con precio `$0`. |
| **Costo faltante** | Línea guardada con `unit_cost = 0`. |

En la interfaz nunca se dice «plantilla», «template» ni «ítem».

---

# 3. Productos

## 3.1 Unidad

En v2, `products` **no tiene ningún campo de unidad**. La migración v3 añade `unit TEXT NOT NULL DEFAULT 'unidad'`.

- Valores permitidos: `unidad` y `mL`. La lista se valida en `inventoryService`, **no** con un `CHECK` de SQLite: cambiar un `CHECK` obligaría a reconstruir `products`, y eso es peligroso (§6.1).
- Todos los productos existentes quedan en `unidad`, así que se comportan igual que en v0.1.0.
- Las cantidades siguen siendo **enteras** y se expresan en la unidad del producto. Un frasco de 10 mL se registra como 10, no como 1.
- `cost_price` y `sale_price` son montos **por unidad**: con `mL`, pesos por mL.
- La interfaz muestra la unidad junto a la cantidad: `30 mL`. Con `unidad` muestra solo el número.

## 3.2 Cuándo se puede cambiar la unidad

Cambiar la etiqueta de un producto con 3 frascos lo convertiría en «3 mL». Por eso la unidad solo se puede cambiar si el producto **no tiene movimientos y su cantidad es 0**. En otro caso, el servicio responde:

> No se puede cambiar la unidad: el producto ya tiene existencias o movimientos. Crea un producto nuevo con la unidad correcta.

Un producto sin existencias ni movimientos puede estar en un procedimiento frecuente, y su cantidad cambiaría de significado. El servicio lo permite (`inventory` no conoce `procedures`, §7.1), pero el formulario avisa al cambiar la unidad de un producto existente:

> Si este producto está en un procedimiento frecuente, revisa allí la cantidad.

**Pasar a mL un producto de v0.1.0.** Ejemplo: 3 frascos de 10 mL.

1. Crear «Vitamina C (mL)» con unidad `mL` y cantidad inicial 30.
2. Registrar una salida de 3 en el producto antiguo.
3. Cambiar el nombre del antiguo, por ejemplo a «Vitamina C (no usar)».

Si el producto antiguo no tiene movimientos, basta con eliminarlo y crear el nuevo.

**Limitación conocida:** el producto antiguo queda en 0 y sigue apareciendo como agotado en «stock bajo», porque la regla es `quantity <= minimum_quantity`. Quitarlo exigiría poder archivar productos, que está fuera de alcance.

## 3.3 Costo por mL y redondeo

`cost_price` es un entero en pesos. Al dividir el costo del frasco entre sus mL se redondea **al peso más cercano**, y si el costo del frasco es mayor que 0 el mínimo es `$1`. Así un costo pequeño no se confunde con un costo faltante.

```js
// src/utils/cost.js
unitCostFromPack(packCost, packUnits)
// packCost > 0:  Math.max(1, Math.round(packCost / packUnits))
// packCost = 0:  0
```

| Frasco | Costo por mL | Se guarda | Desviación |
|---|---|---|---|
| $35.000 / 10 mL | 3.500 | 3.500 | Ninguna |
| $35.000 / 30 mL | 1.166,67 | 1.167 | +$10 por frasco |
| $4.500 / 1000 mL | 4,5 | 5 | +$500 por bolsa (11 %) |

La desviación es de hasta $0,50 por mL (algo más solo cuando se aplica el mínimo de $1). Es despreciable en productos caros y se nota en los muy baratos por mL.

**Regla para el manual:** lo que se gasta entero, como una bolsa de solución salina, se registra por `unidad`. `mL` es para frascos que se usan por dosis.

El formulario de producto ofrece una ayuda para este cálculo (§8.6). El costo y los mL del frasco **no se guardan**: solo se guarda el resultado.

## 3.4 Sobrantes

Si de un frasco de 10 mL se usan 7 y se descartan 3, el stock mostraría 3 mL que ya no existen. La doctora tiene dos opciones, y el manual recomienda la primera:

1. Poner 10 mL en el procedimiento. El costo incluye lo desechado.
2. Poner 7 mL y registrar una salida manual de 3. Esa salida **no** entra en la ganancia.

## 3.5 Producto que no se vende suelto

Hoy `sale_price = 0` puede significar «no se vende» o «se vende a $0». La columna no admite `NULL`, y cambiarla exigiría reconstruir `products`. La v3 añade `is_sellable INTEGER NOT NULL DEFAULT 1`.

| `is_sellable` | `sale_price` | Significado | En la tabla de productos |
|---|---|---|---|
| `1` | `> 0` | Se vende suelto con precio sugerido | `$12.000` |
| `1` | `0` | Se vende suelto; el precio se escribe al vender | `$0` |
| `0` | siempre `0` | Solo se usa en procedimientos | `Solo procedimientos` |

- Con `is_sellable = 0`, el servicio guarda `sale_price = 0` sin importar lo recibido.
- `createSale` rechaza los productos con `is_sellable = 0`.
- Un producto que se vende suelto también se puede usar como insumo.
- **Al migrar, todos quedan en `1`**, incluso los de precio 0. La app no adivina la intención: la doctora desmarca los que correspondan.
- En el formulario de producto **nuevo**, la casilla «También se vende suelto» empieza **desmarcada**, porque la mayoría serán insumos de procedimientos. Es una regla del formulario: el valor por defecto de la columna y del servicio sigue siendo `1`, para no cambiar los productos ni las llamadas existentes.
- Cambiar esta opción no afecta a las ventas ya registradas, que se pueden consultar y anular.

---

# 4. Modelo de datos v3

`CURRENT_SCHEMA_VERSION = 3`. La migración ejecuta exactamente este SQL:

```sql
ALTER TABLE products ADD COLUMN unit TEXT NOT NULL DEFAULT 'unidad' CHECK (length(trim(unit)) > 0);
ALTER TABLE products ADD COLUMN is_sellable INTEGER NOT NULL DEFAULT 1 CHECK (is_sellable IN (0, 1));

CREATE TABLE procedures (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  name            TEXT NOT NULL CHECK (length(trim(name)) > 0),
  name_key        TEXT NOT NULL CHECK (length(name_key) > 0),
  procedure_date  TEXT NOT NULL,
  price           INTEGER NOT NULL CHECK (price >= 0),
  created_at      TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE procedure_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  procedure_id  INTEGER NOT NULL REFERENCES procedures(id) ON DELETE CASCADE,
  product_id    INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  movement_id   INTEGER NOT NULL REFERENCES movements(id) ON DELETE RESTRICT,
  quantity      INTEGER NOT NULL CHECK (quantity > 0),
  unit_cost     INTEGER NOT NULL CHECK (unit_cost >= 0)
);

CREATE TABLE procedure_templates (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  name             TEXT NOT NULL CHECK (length(trim(name)) > 0),
  name_key         TEXT NOT NULL CHECK (length(name_key) > 0),
  suggested_price  INTEGER CHECK (suggested_price IS NULL OR suggested_price >= 0),
  created_at       TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at       TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE procedure_template_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  template_id  INTEGER NOT NULL REFERENCES procedure_templates(id) ON DELETE CASCADE,
  product_id   INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  quantity     INTEGER NOT NULL CHECK (quantity > 0)
);

CREATE INDEX idx_procedures_date ON procedures(procedure_date);
CREATE INDEX idx_procedures_name_key ON procedures(name_key);
CREATE UNIQUE INDEX idx_procedure_items_unique_product ON procedure_items(procedure_id, product_id);
CREATE INDEX idx_procedure_items_product_id ON procedure_items(product_id);
CREATE UNIQUE INDEX idx_procedure_items_movement_id ON procedure_items(movement_id);
CREATE UNIQUE INDEX idx_procedure_templates_name_key ON procedure_templates(name_key);
CREATE UNIQUE INDEX idx_template_items_unique_product ON procedure_template_items(template_id, product_id);
CREATE INDEX idx_template_items_product_id ON procedure_template_items(product_id);
CREATE INDEX idx_sale_items_movement_id ON sale_items(movement_id);
```

Decisiones del modelo:

- **`procedures` guarda el precio cobrado.** Ingresos y costos salen de tablas distintas (§5.2).
- **`procedure_items.unit_cost`** es una copia de `products.cost_price` al registrar, igual que en `sale_items`.
- **La cortesía no tiene columna:** es `price = 0`.
- **No hay clave foránea entre `procedures` y `procedure_templates`.** Los une `name_key` (§5.4). Borrar un frecuente no toca el historial.
- **`movements` no cambia.** El vínculo vive en `procedure_items.movement_id`, como en `VENTAS_SPEC.md` §2.3.
- **`suggested_price` admite `NULL`** (sin precio sugerido), distinto de `0` (cortesía habitual).
- La migración **no inserta ningún procedimiento frecuente**. Los de ejemplo solo existen en `seed:dev`.

---

# 5. Reglas de negocio

## 5.1 Registrar un procedimiento

Todo ocurre en **una transacción**. Si algo falla, no queda nada guardado.

1. **Nombre** obligatorio, máximo 80 caracteres. Se recorta y sus espacios seguidos se reducen a uno.
2. **Fecha** `YYYY-MM-DD`; por defecto, hoy (fecha local). Se admiten fechas anteriores.
3. **Precio** entero entre 0 y 1.000.000.000. Es obligatorio: vacío es un error, no una cortesía.
4. **Insumos:** cero o más. Cada producto aparece **una sola vez**; si se repite, se rechaza.
5. Por cada insumo: el producto existe, la cantidad es un entero entre 1 y 1.000.000, y hay stock suficiente. Se crea la salida, se descuenta el stock y se guarda la línea con su `unit_cost`.
6. Un costo faltante **no bloquea** el registro.
7. Si se marcó «Guardar como procedimiento frecuente», la plantilla se crea en la misma transacción.

Como en las ventas, la salida de inventario queda con la fecha real de registro, aunque `procedure_date` sea anterior.

## 5.2 Cálculos

Por procedimiento:

```
costo     = Σ (quantity × unit_cost)      0 si no tiene insumos
ganancia  = price − costo                 puede ser negativa
margen    = ganancia / price              sin valor («—») si price = 0
```

**Nunca se une `procedures` con `procedure_items` para sumar `price`.** Ese `JOIN` cuenta el precio una vez por insumo y omite los procedimientos sin insumos. Primero se calcula el costo de cada procedimiento y después se suma:

```sql
WITH per_procedure AS (
  SELECT
    procedures.price,
    COALESCE((SELECT SUM(quantity * unit_cost) FROM procedure_items
              WHERE procedure_id = procedures.id), 0) AS cost,
    EXISTS (SELECT 1 FROM procedure_items
            WHERE procedure_id = procedures.id AND unit_cost = 0) AS missing_cost
  FROM procedures
  WHERE (@from IS NULL OR procedure_date >= @from)
    AND (@to IS NULL OR procedure_date <= @to)
)
SELECT
  COUNT(*) AS count,
  COALESCE(SUM(price = 0), 0) AS courtesy_count,
  COALESCE(SUM(CASE WHEN price = 0 THEN cost ELSE 0 END), 0) AS courtesy_cost,
  COALESCE(SUM(price), 0) AS revenue,
  COALESCE(SUM(cost), 0) AS cost,
  COALESCE(SUM(price - cost), 0) AS profit,
  COALESCE(SUM(missing_cost), 0) AS missing_cost_count
FROM per_procedure
```

### Cortesías

Una cortesía descuenta stock, guarda `unit_cost`, cuenta como procedimiento realizado, aporta `$0` de ingresos y resta su costo de la ganancia.

**Ticket promedio** = ingresos por procedimientos ÷ **todos** los procedimientos, incluidas las cortesías. Se redondea al peso y no tiene valor («—») si no hay procedimientos. No incluye las ventas de productos.

Como las cortesías lo bajan, siempre se muestran al lado su **número** y su **costo total**.

### Ejemplo de referencia (sirve de caso de prueba)

| Procedimiento | Precio | Insumos (cantidad × costo) | Costo | Ganancia |
|---|---|---|---|---|
| Sueroterapia | $180.000 | 2 × 1.000, 10 mL × 350, 1 × 0 | $5.500 | $174.500 |
| Sueroterapia (cortesía) | $0 | 2 × 1.000, 10 mL × 350 | $5.500 | −$5.500 |
| Valoración | $50.000 | Ninguno | $0 | $50.000 |
| **Total** | **$230.000** | | **$11.000** | **$219.000** |

- 3 procedimientos, 1 de cortesía con un costo de $5.500, y 1 con costo faltante.
- Ticket promedio: 230.000 ÷ 3 = **$76.667**. Sin la cortesía sería $115.000.
- Si ese día también se vendió un producto por $50.000 con costo de $30.000, los totales son: ingresos $280.000, costo $41.000 y ganancia **$239.000**.

### Totales

```
ingresos  = ingresos por procedimientos + ingresos por ventas
costo     = costo de insumos + costo de productos vendidos
ganancia  = ingresos − costo
```

Solo `reportsService` hace esta suma. Las salidas manuales no entran en la ganancia, igual que en v0.1.0.

### Etiqueta de la ganancia

La ganancia es lo cobrado menos el costo de insumos y productos. Junto a cada total de ganancia se muestra: **«No incluye honorarios ni otros gastos.»**

### Costo faltante

Una línea con `unit_cost = 0` infla la ganancia. Se avisa en tres momentos, sin bloquear:

1. **Al elegir el producto:** «Sin costo de compra: la ganancia se verá más alta de lo real.»
2. **En el historial:** la marca «Falta un costo».
3. **En los reportes:** cuántos procedimientos y ventas del periodo tienen algún costo faltante.

Un insumo recibido gratis también cuenta como faltante, porque la app no puede distinguirlo. Cargar el costo después **no corrige** los registros ya guardados: hay que anularlos y registrarlos de nuevo.

## 5.3 Anular

En una transacción, y en este orden:

1. Leer el procedimiento y sus líneas.
2. Devolver cada cantidad al stock.
3. Borrar el procedimiento, que borra sus líneas en cascada.
4. Borrar los movimientos vinculados.

El orden 3 → 4 es obligatorio, porque `movement_id` tiene `ON DELETE RESTRICT`. El resultado es el mismo que si nunca se hubiera registrado. Los procedimientos frecuentes no cambian.

## 5.4 Nombres sin duplicados

`name_key` es el nombre sin tildes, sin mayúsculas y **sin espacios**:

```js
name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, '')
```

«Sueroterapia», « SUERO  terapia » y «suero terapia» comparten la clave `sueroterapia`. La clave **se calcula siempre en JavaScript** y se guarda en la columna; los índices `UNIQUE` y las comparaciones trabajan sobre ella. No se usan `LOWER()` ni `COLLATE NOCASE` de SQLite, porque no entienden letras con tilde.

**Invariante:** todos los procedimientos con la misma `name_key` tienen el mismo `name`. Para mantenerlo:

- **Al registrar:** si existe un frecuente con esa clave, se usa su nombre. Si no, el del último procedimiento con esa clave. Si tampoco hay, el que escribió la doctora.
- **Al crear un frecuente:** los procedimientos con esa clave adoptan su nombre.
- **Al renombrar un frecuente:** los procedimientos con la clave anterior reciben el nombre y la clave nuevos, en la misma transacción. Así corregir una errata no parte los reportes en dos filas. No cambia ningún monto ni cantidad.
- **Al borrar un frecuente:** el historial no cambia.

Dos frecuentes no pueden compartir clave: «Ya existe el procedimiento frecuente "Sueroterapia".»

## 5.5 Procedimientos frecuentes

- Nombre, precio sugerido opcional y cero o más insumos con su cantidad, sin productos repetidos.
- No revisan el stock: son una guía, no un registro.
- Al elegirlos se **copian** al formulario sus insumos y, si lo tiene, su precio sugerido. Todo se puede cambiar en cada atención, y eso no modifica el frecuente.
- El precio sugerido solo rellena el campo. Cambiarlo después **no altera ningún procedimiento registrado**, que conserva su `price`.
- Editarlo reemplaza su lista de insumos completa y no cambia los insumos de procedimientos ya registrados.
- Un producto que está en un frecuente no se puede eliminar. `inventory` no conoce `procedures`, así que `deleteProduct` traduce el error de clave foránea de SQLite: «No se puede eliminar: el producto está en uso, por ejemplo en un procedimiento frecuente.»

---

# 6. Migración, copia previa y rollback

## 6.1 Migración v2 → v3

- **Solo añade:** dos columnas con valor por defecto, cuatro tablas y nueve índices. No hay `UPDATE`, `DROP` ni reconstrucciones.
- **Está prohibido reconstruir `sales`, `products` o `movements`.** Con las claves foráneas activas, `DROP TABLE sales` borra en cascada todo `sale_items`, y `PRAGMA foreign_keys = OFF` no tiene efecto dentro de la transacción de la migración.
- Corre en su propia transacción junto con `user_version`, como las anteriores.

## 6.2 Copia previa

En v0.1.0, `main.js` migra **antes** del backup automático, y este se omite si hay uno de menos de 24 horas. En v0.2.0, el arranque queda así:

1. Calcular rutas y llamar a `configureBackupsDir(backupsDir)`.
2. `await backupBeforeMigration(databasePath)`.
3. `initDatabase(databasePath)`, que migra.
4. Handlers, backup automático y ventana, como hoy.

`backupBeforeMigration` abre la BD en **solo lectura** y lee `user_version`:

- **No hay archivo, o la versión es 0 o la actual:** no hace nada.
- **Versión futura:** no hace nada; `initDatabase` ya la rechaza.
- **Versión entre 1 y la actual − 1:** crea la copia con el Online Backup API, que incluye lo pendiente en el `-wal`, y la verifica con `integrity_check` y `user_version`.

**Nombre:** `premigracion_v2_YYYY-MM-DD_HHMMSS.db`, en la carpeta de backups. A propósito **no** cumple el patrón C4: así la rotación de 30 copias nunca la borra, ni en v0.2.0 ni en v0.1.0. A cambio, no aparece en «Copias disponibles» y se recupera con «Restaurar desde archivo…».

**Si la copia falla, no se migra.** Antes de cerrarse, la app muestra un diálogo en español (nunca un cierre silencioso) y deja la BD como estaba:

> **No se pudo preparar la actualización**
>
> No se pudo crear la copia de seguridad previa a la actualización, así que la aplicación se cerrará. Tus datos no se modificaron.
>
> Revisa que haya espacio libre en el disco y vuelve a abrir la aplicación. Si el problema continúa, pide ayuda técnica.

Si la copia falla porque la base de datos **está dañada**, el diálogo es otro, porque revisar el disco no ayudaría:

> **No se pudo abrir la base de datos**
>
> El archivo de datos está dañado, así que la aplicación se cerrará. No se modificó nada.
>
> Pide ayuda técnica para recuperar una copia de seguridad.

En los dos se añaden debajo la ruta de la base de datos y el detalle del error. Si la migración falla después, la copia queda guardada y la transacción revierte la BD a v2.

## 6.3 `backupService.js`

| Caso | Comportamiento |
|---|---|
| Exportar | Sin cambios |
| Restaurar una copia v1 o v2 | Sin cambios: se migra una copia temporal, se compara el esquema y al reiniciar queda en v3. El archivo original no se modifica |
| Restaurar una copia v3 | Sin cambios |
| Restaurar una copia v3 **en v0.1.0** | Se rechaza: «El archivo fue creado por una versión más nueva…» |
| Nuevo | `backupBeforeMigration`, dentro de la misma cola de operaciones |

## 6.4 Rollback a v0.1.0

La doctora confirmó el 2026-12-24 que no ha usado v0.1.0 y que esperará a v0.2.0, así que no hay datos reales que migrar. La migración aditiva y la copia previa se mantienen, porque pudo abrir el programa y crear una BD v2 vacía, y porque servirán en versiones futuras. Esta guía queda como referencia y **no se ensaya** con el instalador.

v0.1.0 no abre una BD v3: muestra un error y se cierra. Por eso hay que apartar la BD antes de abrirla.

> **Se pierde lo registrado después de actualizar**: v0.1.0 no puede leer procedimientos ni ventas guardados en v3.

1. Si v0.2.0 abre, usar **«Guardar copia en otro disco…»** para conservar los datos v3.
2. Cerrar la app.
3. En `%APPDATA%\inventario-consultorio\`, cambiar el nombre de la carpeta `database` a `database_v3`. No borrarla.
4. Desinstalar v0.2.0 (los datos no se borran) e instalar `inventario-consultorio-0.1.0-setup.exe`.
5. Abrir v0.1.0. Arranca vacía, y es lo esperado.
6. En **Copias de seguridad → «Restaurar desde archivo…»**, elegir `%APPDATA%\inventario-consultorio\backups\premigracion_v2_….db`. La app se reinicia con los datos anteriores a la actualización.

Los backups `backup_….db` creados por v0.2.0 seguirán en la lista de v0.1.0, pero los rechazará sin cambiar nada.

## 6.5 Pruebas obligatorias

- **BD v2 sintética poblada**, con el DDL de v0.1.0 copiado literalmente en el helper y no tomado de `migrations`. Así la prueba detecta si alguien modifica por error una migración antigua.
- Después de migrar, todas las filas y columnas de v2 son idénticas, incluido `updated_at`.
- El esquema migrado desde v2 es igual al creado desde cero.
- Una v3 que falla a la mitad deja la BD en v2, sin tablas ni columnas parciales.
- La copia previa incluye datos que solo estaban en el `-wal`, se crea aunque haya un backup reciente y no se repite con la BD ya en v3.
- Si la carpeta de backups no se puede escribir, la BD sigue en v2.

---

# 7. Arquitectura

## 7.1 Dominios

```
reports ──► procedures ──► inventory
   │                          ▲
   ├────────► sales ──────────┤
   └──────────────────────────┘
```

- **`backend/modules/procedures/`**: `proceduresRepository.js`, `proceduresService.js`, `templatesRepository.js` y `templatesService.js`. Puede importar `productRepository` y `movementRepository`. No importa nada de `sales`.
- **`backend/modules/reports/`**: solo lectura. Es el **único** lugar que combina dominios: totales y origen de los movimientos.
- **`inventory` no importa nada** de `sales`, `procedures` ni `reports`.
- `movementRepository.remove` queda reservado para `cancelSale` y `cancelProcedure`.

Las transacciones viven en los servicios y el SQL en los repositories, como en `PROYECT_SPEC.md` §5.

## 7.2 Origen de los movimientos

`reportsService` toma la página que devuelve `inventoryService` y añade a cada movimiento su origen, con una sola consulta por página:

```js
origin: { type: 'procedure', id, name } // «Sueroterapia»
origin: { type: 'sale', id, name: null } // venta de productos
origin: null // registro manual
```

Los canales `inventory:movements:getPage` e `inventory:dashboard:getRecentMovements` conservan su nombre; solo cambia el servicio al que llaman sus handlers.

## 7.3 IPC

`window.api` gana dos grupos con funciones explícitas, sin `invoke` genérico. El preload sigue en CJS, con `sandbox: true` y `contextIsolation: true`.

| `window.api` | Canal |
|---|---|
| `procedures.create(payload)` | `procedures:create` |
| `procedures.cancel(id)` | `procedures:cancel` |
| `procedures.getPage(options)` | `procedures:getPage` |
| `procedures.getItems(id)` | `procedures:getItems` |
| `procedures.getTop(filters)` | `procedures:getTop` |
| `procedures.getSupplyUsage(filters)` | `procedures:getSupplyUsage` |
| `procedures.templates.list()` | `procedures:templates:list` |
| `procedures.templates.create(payload)` | `procedures:templates:create` |
| `procedures.templates.update(id, payload)` | `procedures:templates:update` |
| `procedures.templates.remove(id)` | `procedures:templates:remove` |
| `reports.getSummary(filters)` | `reports:getSummary` |

Todos usan `handleResult`, que valida el remitente y devuelve `{ success, data | message }`. El renderer los consume solo mediante `src/services/proceduresService.js`, `procedureTemplatesService.js` y `reportsService.js`.

`sales:getSummary` se elimina cuando la interfaz deje de usarlo. Las firmas y formas exactas están en los contratos C8–C16 de `ROADMAP.md`.

---

# 8. Interfaz

Se aplica `DESIGN.md`: panel hueso para registrar, montos a la derecha con `tabular-nums`, oro solo como trazo, estados siempre con texto, y ladrillo solo para pérdidas, errores y anulaciones. La referencia es una ventana de 1000×700.

## 8.1 Navegación

La sección «Ventas» pasa a llamarse **«Procedimientos y ventas»**. Conserva la clave `sales`, su icono y su posición. Siguen siendo cinco secciones.

Medido con Kumbh Sans, el menú ocupa 672px a 1000px de ancho y cabe. Con iconos ocupa 870px, y no cabría entre 1080px y unos 1120px. Por eso los iconos y la separación amplia aparecen desde **1140px** en lugar de 1080px, y la separación intermedia desde 940px en lugar de 860px.

Dentro de la pantalla hay cuatro vistas, con `SectionTabs`:

1. **Procedimientos** (la que se abre por defecto)
2. **Venta de productos**
3. **Procedimientos frecuentes**
4. **Reportes**

`SectionTabs` es un `nav` de botones de texto con una línea de 2px `brown-600` bajo el activo y `aria-current="page"`. No usa oro, que queda para la sección principal. Al cambiar de vista se descarta lo que esté a medio escribir, igual que hoy al cambiar de sección.

## 8.2 Vista «Procedimientos»

**Formulario «Registrar procedimiento»**

- **Procedimiento:** campo de texto con sugerencias (`datalist`) de los frecuentes. La coincidencia usa `name_key`.
  - Si coincide con un frecuente y la doctora no ha tocado insumos ni precio, se cargan solos.
  - Si ya los tocó, no se sobrescriben: aparece «Cargar insumos habituales».
  - Si no coincide con ninguno, aparece la casilla «Guardar como procedimiento frecuente».
- **Fecha:** hoy por defecto.
- **Precio cobrado:** obligatorio. Si es `0`, se muestra «Se registrará como cortesía: descuenta insumos y no suma ingresos.»
- **Insumos usados:** empieza vacío, con «Sin insumos. Agrégalos si el procedimiento gastó productos.» y el botón «+ Agregar insumo». Cada línea tiene producto (con su stock y unidad), cantidad con la unidad, costo y «Quitar». Un producto ya elegido no se ofrece en otra línea.
- **Avisos por línea:** stock insuficiente (ladrillo) y costo faltante (ocre).
- **Pie:** «Costo de insumos», «Ganancia estimada» con la aclaración de §5.2, y el botón «Guardar procedimiento».

El formulario funciona aunque no haya productos registrados, porque se permiten 0 insumos.

**Historial de procedimientos** (paginado)

| Fecha | Procedimiento | Insumos | Cobrado | Ganancia | Acciones |
|---|---|---|---|---|---|

- Debajo del nombre, si aplica: «Cortesía» y «Falta un costo».
- Una ganancia negativa va en ladrillo y con signo.
- «Ver detalle» muestra insumo, cantidad con unidad, costo unitario y costo. Sin insumos: «Este procedimiento no usó insumos.»
- «Anular» abre `ConfirmDialog`: título «¿Anular "Sueroterapia" del 24/12/2026 por $180.000?», texto «Los insumos volverán al inventario.» y botones «Anular procedimiento» y «Conservar procedimiento».

## 8.3 Vista «Venta de productos»

Es el formulario y el historial de v0.1.0, con estos cambios:

- Solo se ofrecen productos con `is_sellable = 1`. Si no hay ninguno, se explica cómo marcarlos en Productos.
- Una línea con precio `0` avisa: «Esta línea se venderá a $0.»
- Aviso de costo faltante, igual que en los insumos.
- Cantidades con su unidad.

## 8.4 Vista «Procedimientos frecuentes»

- Lista con nombre, precio sugerido («—» si no tiene) y resumen de insumos, con «Editar» y «Eliminar».
- Formulario: nombre, «Precio sugerido (opcional)» e insumos con el mismo componente del registro.
- Al editar el nombre: «El nombre también cambiará en los procedimientos ya registrados.»
- Sin frecuentes: «Guarda aquí los procedimientos que más haces, con sus insumos habituales, para registrarlos más rápido.»
- «Eliminar» se confirma con «Los procedimientos ya registrados no cambian.»

## 8.5 Vista «Reportes»

Un solo filtro «Desde / Hasta» para toda la vista. De arriba abajo:

1. **Resumen del periodo:** ingresos, costo y ganancia totales, con margen y la aclaración sobre honorarios.
2. **Desglose:** tabla con las filas Procedimientos, Venta de productos y Total, y las columnas Registros, Ingresos, Costo y Ganancia.
3. **Procedimientos:** realizados, ticket promedio («Incluye cortesías») y cortesías («3 · costo $16.500»).
4. **Aviso de costos faltantes**, si los hay.
5. **Procedimientos más realizados:** veces, ingresos, costo, ganancia y margen. Se ordena por veces, ingresos, ganancia o margen.
6. **Insumos usados en procedimientos:** cantidad con unidad, en cuántos procedimientos y costo. Se ordena por costo o por número de procedimientos. **No se ordena por cantidad**, porque mezclaría mL con unidades.
7. **Productos vendidos:** la tabla de v0.1.0, solo con ventas directas.

Un valor que no se puede calcular se muestra como «—», nunca como 0.

## 8.6 Productos

**Formulario**

- **Unidad:** `unidad` o `mL`. Al editar con existencias se muestra como texto fijo.
- Las etiquetas siguen a la unidad: «Costo de compra por mL», «Cantidad inicial (mL)».
- Con `mL`, la ayuda **«Calcular desde el frasco»**: costo del frasco y mL por frasco. Rellena el costo por mL y muestra el redondeo aplicado.
- **«También se vende suelto»:** casilla. «Precio de venta» solo aparece si está marcada.

**Tabla:** cantidad y mínima con unidad, y la columna de precio según §3.5. Un producto sin costo muestra «Sin costo» bajo el nombre.

## 8.7 Movimientos y Dashboard

- **Tabla de movimientos (compartida):** debajo del nombre del producto, una segunda línea en `ink-500` con el origen: «Procedimiento: Sueroterapia» o «Venta de productos». Los registros manuales no la llevan. No se añade una columna, porque en el Dashboard a 1000px la tabla dispone de unos 520px.
- **Cantidades con unidad** en movimientos, formularios y stock bajo («10 de 30 mL»).
- **Dashboard:** «Ingreso de hoy» y «Ganancia total» incluyen procedimientos y ventas. Bajo «Ganancia total» se lee «Sin honorarios ni otros gastos». El resto no cambia.

---

# 9. Reglas para los agentes

1. Montos y cantidades siempre `INTEGER`, validados con `toInteger`.
2. `unit_cost` es una copia al registrar: nunca se lee `products.cost_price` para mostrar un registro ya guardado.
3. Nunca se suma `procedures.price` a través de un `JOIN` con `procedure_items`.
4. Solo `backend/modules/reports/` combina dominios.
5. La migración v3 no se cambia después de publicarse: cualquier ajuste va en una v4.
6. No se incluyen procedimientos clínicos de ejemplo fuera de `seed:dev` y las pruebas.
7. No se guardan datos de pacientes, tampoco en campos de texto libre.
