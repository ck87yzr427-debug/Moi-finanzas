# Moi Finanzas 1.8.0

## Preparar y aprobar

1. En **Proyectos → + Presupuesto**, indica el cliente y los trabajos, uno por línea.
2. Elige mano de obra por horas o un importe total. La duración prevista se conserva también con importe fijo.
3. Añade cada material, cantidad y precio. Pulsa **Listo** para dejar visible solo el nombre. Pulsa **Editar** en su fila para modificarlo otra vez.
4. El total suma mano de obra + materiales + desplazamiento + imprevistos. Ejemplo: 700 € de trabajo y 80 € de materiales = 780 €, con desplazamiento e imprevistos a cero.
5. Guarda y pulsa **Descargar PDF**. Incluye trabajos, horas/días, material aproximado y mano de obra. Usa el total con imprevistos, si los has indicado; no añade impuestos automáticamente.
6. Pulsa **Aprobar con imprevistos** o **Aprobar con base**. También puedes guardar con estado **Aprobado**, que usa el total con imprevistos. Se crea un solo proyecto y el presupuesto sale de la lista de pendientes.

## Trabajar y finalizar

Las secciones **Presupuestos**, **Proyectos en curso** y **Proyectos finalizados** se abren y cierran pulsando su título. Muestran un contador.

Dentro del proyecto, registra el adelanto como **Abono**. Baja el pendiente de cobrar y aumenta la caja disponible. Registra cada compra de material una sola vez: reduce la caja, sin volver a descontar el material previsto. Las herramientas siguen en **Trabajo → Herramientas e inversión**.

**Consultar / editar presupuesto** abre el presupuesto asociado. Cambiarlo después de aprobar no modifica automáticamente el precio acordado ni los materiales del proyecto. Estos se pueden editar dentro del proyecto. La mano de obra fija conserva su importe separado en su previsión.

**PDF aprobado** conserva la versión y el modo de precio elegidos al aprobar desde 1.8.0, aunque luego modifiques el presupuesto. En proyectos anteriores, **PDF del presupuesto** usa la información disponible y no promete recuperar una versión histórica que no se guardó.

Pulsa **Finalizar proyecto**, indica fecha y horas reales y guarda. Aparece en **Proyectos finalizados**. Se pueden seguir consultando abonos, compras y documentos.

## Eliminar

Hay un botón **Eliminar** en cada presupuesto y proyecto, incluidos los finalizados, con confirmación.

- Eliminar un presupuesto conserva el proyecto y una copia del documento disponible.
- Eliminar un proyecto conserva sus movimientos y retiradas como generales. Si su presupuesto aún existe, vuelve a ser accesible en Presupuestos, para poder revisarlo o eliminarlo también. Los presupuestos antiguos sin proyecto asociado permanecen accesibles por la misma razón.
- Eliminar material previsto conserva las compras ya registradas.

## Actualización y verificación

Abre la app con conexión y vuelve a abrirla para recibir el nuevo código. Ajustes debe mostrar **1.8.0**. No borres datos del navegador para actualizar. Se mantiene el inicio de sesión al abrir y la sincronización existente.

58 comprobaciones automáticas con datos ficticios: 34 de cálculos/PDF/caché y 24 de navegador. Se ha revisado visualmente un PDF real y la interfaz móvil emulada. Quedan fuera de estas pruebas las credenciales reales de Supabase y Safari en un iPhone físico.
