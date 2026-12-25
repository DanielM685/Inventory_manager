---
name: Inventario Consultorio
description: Interfaz de C'MINE para inventario, procedimientos y ventas, unida por un trazo dorado continuo
colors:
  gold: '#C9A02C'
  gold-pale: '#E9DFC6'
  brown-action: '#6B3F12'
  brown-action-deep: '#52300D'
  ground: '#FFFFFF'
  bone: '#F3EFE9'
  bone-line: '#E6DED3'
  ink: '#211A13'
  ink-soft: '#6B5B49'
  moss-entry: '#2F6B5A'
  sienna-exit: '#8A4B08'
  brick-alert: '#A8321F'
  ochre-warning: '#735306'
typography:
  display:
    fontFamily: 'Kumbh Sans, Segoe UI, system-ui, sans-serif'
    fontSize: '54px'
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: '-0.02em'
  headline:
    fontFamily: 'Kumbh Sans, Segoe UI, system-ui, sans-serif'
    fontSize: '28px'
    fontWeight: 600
  title:
    fontFamily: 'Kumbh Sans, Segoe UI, system-ui, sans-serif'
    fontSize: '20px'
    fontWeight: 600
  body:
    fontFamily: 'Kumbh Sans, Segoe UI, system-ui, sans-serif'
    fontSize: '15px'
    fontWeight: 400
  label:
    fontFamily: 'Kumbh Sans, Segoe UI, system-ui, sans-serif'
    fontSize: '13px'
    fontWeight: 500
rounded:
  md: '8px'
  lg: '12px'
components:
  button-primary:
    backgroundColor: '{colors.brown-action}'
    textColor: '{colors.ground}'
    rounded: '{rounded.md}'
    padding: '10px 16px'
  button-primary-hover:
    backgroundColor: '{colors.brown-action-deep}'
  nav-item:
    textColor: '{colors.ink-soft}'
  nav-item-active:
    textColor: '{colors.ink}'
---

# Design System: Inventario Consultorio

## Overview

**Creative North Star: "Trazo continuo"**

El símbolo de C'MINE está dibujado con una sola línea. La interfaz usa ese mismo trazo para unir las dos mitades del negocio: el dinero y el stock. Todo lo demás es sobrio, claro y fácil de leer.

**Key Characteristics:**

- Fondo blanco y cabecera hueso.
- Oro solo como trazo, nunca como texto.
- Una familia tipográfica, incluida en la app.
- Iconos de línea con extremos redondos.

## Colors

Neutros cálidos y tinta marrón, con el oro de la marca como único acento. Los valores salen del logo y de los iconos vistos en capturas; no son un manual oficial. Las escalas completas están en `tailwind.config.js` (`gold`, `ink`, `brown`, `moss`, `sienna`, `brick`, `ochre`).

### Primary

- **Oro C'MINE** (#C9A02C): línea del Dashboard, sección activa y medidores.
- **Marrón de acción** (#6B3F12): botones, enlaces y foco.

### Tertiary

- **Musgo** (#2F6B5A): entradas y mensajes de éxito.
- **Siena** (#8A4B08): salidas.
- **Ladrillo** (#A8321F): agotado, pérdidas, errores y acciones destructivas.
- **Ocre** (#735306): avisos y stock bajo en tablas.

### Neutral

- **Blanco** (#FFFFFF): fondo de trabajo.
- **Hueso** (#F3EFE9): cabecera, carga y fondos suaves.
- **Tinta** (#211A13) y **tinta suave** (#6B5B49): texto principal y secundario.

### Named Rules

**The Gold Is Line Rule.** El oro no se usa en texto: sobre blanco solo alcanza 2,46:1.

**The Words First Rule.** Ningún estado depende solo del color: siempre lleva texto o signo.

## Typography

**Display / Body / Label Fonts:** Kumbh Sans variable (`src/assets/fonts/`, licencia OFL), con Segoe UI de reserva. Es geométrica, como el logotipo.

### Hierarchy

- **Display** (600, 54px; 38px por debajo de 1200px): cifra principal de cada mitad del Dashboard.
- **Headline** (600, 28px; 24px por debajo de 1200px): título de pantalla.
- **Title** (600, 20px; 18px en subsecciones): secciones.
- **Body** (400 a 600, 15px; 14px en textos de ayuda): datos y texto.
- **Label** (500, 13px): encabezados de tabla, en minúscula normal.

Las cifras usan `tabular-nums`.

## Layout

- Cabecera fija de 72px (80px desde 1200px) con el símbolo, C'MINE y cinco secciones.
- Todas las pantallas llegan a 1440px, con márgenes de 32px o 56px, alineadas con la cabecera.
- El Dashboard divide el trabajo en 5/7 columnas y pasa a una por debajo de 860px.
- Los iconos del menú aparecen desde 1140px, porque «Procedimientos y ventas» necesita más ancho. Por debajo de 760px se oculta el nombre junto al símbolo.
- La ventana de referencia es 1000×700.

## Elevation & Depth

La interfaz es plana: separa con espacio, líneas de 1px y el fondo hueso. Solo los diálogos se elevan (`0 16px 40px rgb(33 26 19 / 0.24)`) sobre un velo de tinta al 50 %.

## Shapes

Trazos de grosor constante y curvas amplias, como el símbolo. Botones y campos con esquinas de 8px; paneles, de 12px.

## Components

### Buttons

Sólidos y directos. Fondo marrón con texto blanco; al pasar el cursor se oscurecen, y deshabilitados bajan a 60 % de opacidad. Guardar entrada usa musgo y guardar salida usa siena.

Los secundarios son blancos con borde `ink-400`. Las acciones de fila son texto: marrón, o ladrillo si eliminan o anulan. Las clases compartidas están en `src/components/styles.js`.

### Forms

Lo que se registra va en un panel hueso, sin borde ni sombra. Campos blancos de 42px con borde `ink-400` (#7F7160), que sobre blanco supera 3:1. Las cantidades y los montos se alinean a la derecha.

### Confirm Dialog

`ConfirmDialog.jsx`. Pregunta en el título, consecuencia debajo y un verbo concreto en el botón. El foco empieza en la opción que no cambia nada y Escape cancela. Ladrillo solo si la acción elimina o anula.

### Navigation

Texto con una línea dorada de 4px bajo la sección activa. Al pasar el cursor, la línea es `ink-300`. La sección activa lleva `aria-current="page"`.

### Section Tabs

`SectionTabs.jsx`. Cambia de vista dentro de una sección, debajo del título: Procedimientos, Venta de productos, Procedimientos frecuentes y Reportes. Texto de 15px sobre una línea `ink-200` de 1px; la vista activa lleva una línea marrón de 2px y `aria-current="page"`. Es marrón y fina para no competir con la línea dorada de la cabecera. Si no caben, la fila se desplaza sin partir los nombres.

### Alerts

`Alert.jsx`. Mensaje con icono y borde suave: musgo para éxito, ladrillo para error, ocre para aviso y tinta para información. Los que responden a una acción (guardar, anular, eliminar, copiar, restaurar) usan `scrollOnShow`: si quedan fuera de la ventana, la página se desplaza hasta ellos, por debajo de la cabecera. Los avisos informativos no mueven la página.

### Continuous Line

`ContinuousLine.jsx`. Recorre la franja de resumen y dibuja la figura de C'MINE en el centro. Es pálida (#E9DFC6) mientras carga o si falla, y se vuelve dorada de izquierda a derecha en 0,7 s cuando llegan los datos. Con movimiento reducido cambia sin animación.

### Stock Meter

`LowStockTable.jsx`. Trazo dorado de 6px sobre una guía de 2px que muestra la cantidad respecto a la mínima, siempre con el texto «1 de 3». Los más urgentes van primero, y se muestran ocho antes de «Ver los N productos».

### Tables

Encabezados sin mayúsculas forzadas, filas separadas por líneas de 1px y cantidades alineadas a la derecha.

## Do's and Don'ts

### Do:

- **Do** usar marrón (#6B3F12) en acciones y enlaces.
- **Do** mostrar «—» cuando un dato no se pudo cargar, nunca un cero falso.
- **Do** dibujar los iconos nuevos como línea de 1,6 con extremos redondos.
- **Do** incluir en la app cualquier fuente o imagen: la CSP bloquea recursos externos.

### Don't:

- **Don't** escribir texto en oro.
- **Don't** repetir la línea continua como adorno en otras pantallas: representa el vínculo entre ingresos y stock.
- **Don't** añadir tendencias o gráficos sin datos históricos que los respalden.
