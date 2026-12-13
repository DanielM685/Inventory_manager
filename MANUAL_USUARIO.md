# Manual de uso — Inventario Consultorio

Guía rápida para usar la aplicación de inventario del consultorio. No necesitas conocimientos técnicos para seguirla.

---

## 1. Instalar la aplicación

Este paso solo se hace **una vez** (la primera vez que se usa la aplicación en el computador, o cuando se instale una versión nueva).

1. Te entregarán un archivo llamado algo como **`inventario-consultorio-0.1.0-setup.exe`**. Guárdalo donde lo puedas encontrar fácil (por ejemplo, en "Descargas" o el Escritorio).
2. Haz **doble clic** sobre ese archivo para iniciar la instalación.
3. Es posible que Windows muestre una advertencia azul que dice **"Windows protegió su PC"** (esto pasa porque la aplicación es nueva y todavía no tiene una firma digital registrada — es normal y esperado, no significa que algo esté mal). Para continuar:
   - Haz clic en **"Más información"**.
   - Luego haz clic en el botón **"Ejecutar de todas formas"**.
4. La instalación ocurre sola, sin más ventanas ni preguntas — no hace falta elegir carpetas ni hacer clic en "Siguiente" varias veces. En unos segundos termina.
5. **No se pide contraseña de administrador**: la aplicación se instala solo para tu usuario de Windows.
6. Al terminar, se crean automáticamente:
   - Un ícono de **Inventario Consultorio** en el Escritorio.
   - Un acceso en el Menú Inicio de Windows.

Con esto la instalación queda lista. Puedes borrar el archivo `setup.exe` si quieres — ya no se necesita, la aplicación quedó instalada en el computador.

> **¿Vas a instalar una versión nueva más adelante?** Puedes hacerlo tranquilamente siguiendo estos mismos pasos: la información del consultorio (productos, movimientos, backups) **no se borra** al instalar una actualización.

---

## 2. Abrir la aplicación

Haz doble clic en el ícono **Inventario Consultorio** del Escritorio, o búscalo en el Menú Inicio de Windows.

La aplicación se abre en una ventana con cuatro pestañas en la parte de arriba:

```
Dashboard   Productos   Movimientos   Copias de seguridad
```

Haz clic en cualquiera de esas pestañas para cambiar de pantalla. Puedes tenerla abierta todo el día sin problema.

---

## 3. Crear un producto

1. Ve a la pestaña **Productos**.
2. Haz clic en el botón **"Nuevo producto"** (arriba a la derecha).
3. Completa:
   - **Nombre** (obligatorio, por ejemplo "Guantes de nitrilo").
   - **Categoría** (opcional, por ejemplo "Bioseguridad").
   - **Cantidad inicial**: cuántas unidades tienes ahora.
   - **Cantidad mínima**: a partir de qué cantidad quieres que la aplicación te avise que se está agotando.
4. Haz clic en **"Crear producto"**.

El producto aparece de inmediato en la lista. Verás un mensaje verde confirmando que se creó correctamente.

### Editar un producto

Haz clic en **"Editar"** junto al producto. Puedes cambiar el nombre, la categoría y la cantidad mínima.

> **Importante:** desde aquí **no se puede cambiar la cantidad actual** de un producto. Eso se hace únicamente registrando una entrada o una salida (ver más abajo) — así el historial de movimientos siempre coincide con el stock real.

### Eliminar un producto

Haz clic en **"Eliminar"** y confirma. Si el producto **ya tiene movimientos registrados** (entradas o salidas), la aplicación no lo dejará eliminar y te lo explicará con un mensaje — esto es intencional, para no perder el historial.

### Buscar un producto

Escribe en el cuadro de búsqueda de la pestaña Productos; la lista se filtra mientras escribes.

---

## 4. Registrar una entrada de stock

Usa esto cuando **llega mercadería nueva** (compraste más guantes, gasas, etc.).

1. Ve a la pestaña **Movimientos**.
2. En el recuadro **"Registrar entrada"**:
   - Selecciona el **Producto**.
   - Escribe la **Cantidad** que ingresó.
   - Haz clic en **"Guardar entrada"**.
3. Verás un mensaje confirmando el producto, la cantidad y el stock resultante.

La cantidad del producto se actualiza automáticamente — no necesitas ir a editarlo.

---

## 5. Registrar una salida de stock

Usa esto cuando **se usa o se entrega** un producto (se gastó, se le dio a un paciente, etc.).

1. Ve a la pestaña **Movimientos**.
2. En el recuadro **"Registrar salida"**:
   - Selecciona el **Producto**.
   - Escribe la **Cantidad** que salió.
   - Haz clic en **"Guardar salida"**.

Si intentas sacar más cantidad de la que hay disponible, la aplicación te avisará y no dejará registrar la salida — así el inventario nunca queda en números negativos.

Más abajo, en la misma pantalla, puedes ver el **historial completo de movimientos**: qué producto, si fue entrada o salida, cuánto, y cuándo.

---

## 6. Revisar el Dashboard

La pestaña **Dashboard** es la pantalla principal — te da un vistazo rápido del estado del inventario sin tener que buscar nada:

- **Productos registrados**: cuántos productos distintos tienes cargados.
- **Productos con stock bajo**: cuántos productos están en su cantidad mínima o por debajo — estos aparecen listados con nombre, cantidad actual y cantidad mínima, para que sepas qué reponer.
- **Movimientos recientes**: las últimas entradas y salidas registradas.

Si todo está en orden, el Dashboard te lo dice con mensajes tranquilizadores en vez de listas vacías confusas.

---

## 7. Crear una copia de seguridad (backup)

La información del consultorio es importante — por eso conviene respaldarla.

**La aplicación ya crea una copia automática una vez al día**, cada vez que la abres (no tienes que hacer nada para eso).

Si quieres crear una copia **en el momento** (por ejemplo, antes de una actualización o simplemente por seguridad):

1. Ve a la pestaña **"Copias de seguridad"**.
2. Haz clic en **"Crear copia de seguridad ahora"**.
3. Espera el mensaje de confirmación con el nombre del archivo creado (algo como `backup_2026-09-16_2200.db`).

---

## 8. ¿Dónde están mis datos?

Toda la información (productos, movimientos y copias de seguridad) se guarda **en este mismo computador**, no en internet ni en la nube. Se encuentra en esta carpeta:

```
C:\Users\<tu usuario de Windows>\AppData\Roaming\inventario-consultorio\
```

Dentro de esa carpeta:

- `database\consultorio.db` → la base de datos con toda la información actual.
- `backups\` → todas las copias de seguridad que se han creado (automáticas y manuales).

**No es necesario que entres a esa carpeta para el uso diario** — es solo para que sepas dónde está la información en caso de que necesites copiarla a un USB o enviarla a soporte técnico.

> Si en algún momento desinstalas o actualizas la aplicación, esta carpeta **no se borra**: tu información sigue intacta.

---

## 9. Qué hacer si algo sale mal

- Si ves un mensaje de error, léelo — está escrito para explicar qué pasó (por ejemplo, "no hay stock suficiente" o "el producto tiene movimientos registrados"). No es un error técnico, es la aplicación cuidando que los datos queden correctos.
- Si la aplicación no abre o se ve rara, ciérrala por completo y vuelve a abrirla.
- Si necesitas restaurar una copia de seguridad, contacta a soporte técnico y entrégale el archivo `.db` de la carpeta `backups\` — la restauración no se hace todavía desde la aplicación misma.
