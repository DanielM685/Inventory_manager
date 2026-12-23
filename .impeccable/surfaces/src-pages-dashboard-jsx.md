---
version: 1
slug: "src-pages-dashboard-jsx"
primary_target: "src/pages/Dashboard.jsx"
related_targets: ["src/navigation/AppNavigator.jsx","src/navigation/NavBar.jsx"]
---

# Marco de la app y Dashboard

- **Alcance:** marco (cabecera y navegación) y Dashboard completos; Productos, Movimientos, Ventas y Copias solo heredan color y tipografía.
- **Modo:** Operate. Código primero; composición en `.impeccable/mocks/decision/trazo.html`.
- **Audiencia y tarea:** la doctora, única usuaria, ve en segundos cómo va el dinero y qué falta en stock, con el mismo peso.
- **Límites:** sin cambios en hooks, servicios, IPC ni backend. Dashboard solo de consulta. Sin datos históricos, por tanto sin tendencias.
- **Estados:** carga, error, sin productos, sin stock bajo, sin movimientos, agotado, en el mínimo, mínimo 0, lista larga, ganancia negativa.
- **Ventana de referencia:** 1000×700.

## Direction contract

- **THESIS:** Una sola línea dorada une el dinero y el stock, porque cada venta descuenta stock. Rechaza la fila de tarjetas de indicadores.
- **OWN-WORLD:** Fondo blanco, cabecera hueso #F3EFE9, tinta #211A13, acciones marrón #6B3F12, oro #C9A02C solo en trazo, sección activa y medidores. Kumbh Sans. Iconos de línea.
- **STORY:** La doctora lee el ingreso de hoy y el stock bajo a la vez, baja a los productos más urgentes y comprueba los últimos movimientos.
- **FIRST VIEWPORT:** Cabecera con símbolo, C'MINE y cinco secciones. Franja con el dinero a la izquierda, el stock a la derecha y la línea que dibuja la figura de C'MINE en el centro. Debajo, medidores (5/12) y movimientos (7/12). Interacción propia: la línea está pálida al cargar y se vuelve dorada de izquierda a derecha cuando llegan los datos.
- **FORM:** Trazo continuo, posición 1 de la lista, elegida por la persona en la página de decisión. seed:7a9150995b49e0f5
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
