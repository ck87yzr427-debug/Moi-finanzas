# Moi Finanzas 1.9.0: documentos con tu marca

## Preparar el documento

Abre un presupuesto y pulsa **Editar datos del presupuesto**. Los materiales se mantienen plegados: abre el nombre para cambiar cantidad, unidad y precio. La mano de obra puede fijarse por horas o como importe total. Los subtotales se actualizan sin cerrar la edición.

Abre **Presentación del PDF** para elegir:

- **Presupuesto** o **Trabajo realizado** como tipo de documento.
- Estilo de partida: reformas, reparaciones o acabados. Cambia únicamente colores, fuente y descripción del servicio.
- Color principal y color de acento, ambos libres; el texto de cabecera cambia a claro u oscuro según contraste.
- Tipografía moderna (Helvetica), clásica (Times) o técnica (Courier).
- Servicio presentado al cliente, referencia, ubicación, validez opcional y condiciones de pago.
- Marca de agua discreta activada o desactivada. El logo de la cabecera permanece.

**Descargar vista previa** utiliza las cantidades y precios de la edición actual, sin guardar ni cerrar el formulario. Guarda después para conservar el estilo de ese cliente/trabajo. El PDF descargado es un documento terminado: las modificaciones se hacen en la app y se descarga de nuevo.

## Cambiar un proyecto ya aprobado

Abre el proyecto y pulsa **Editar documento y precios**. Se carga su documento vigente, incluidos los cambios previos de mano de obra. Puedes modificar materiales, cantidades, precios, alcance y presentación.

Al guardar se muestra el cambio del total para confirmarlo. Se conserva el documento original, el historial y los abonos, gastos y compras. La modificación no registra ningún cobro; el pendiente se calcula con el nuevo total. Se actualiza la previsión de materiales manteniendo sus identificadores. Los ajustes del importe acordado que ya existían se conservan.

El presupuesto de origen continúa independiente. Editarlo como borrador no sustituye el acuerdo del proyecto. **PDF original** conserva su contenido económico; **PDF actualizado** usa la última revisión.

## Trabajo realizado

En el proyecto, pulsa **PDF trabajo realizado**. En un proyecto aún en curso, confirma que los trabajos descritos ya se realizaron o ajusta antes el alcance del documento.

El encabezado será **TRABAJO REALIZADO**. Se muestran trabajos, materiales acordados, horas reales registradas, total del trabajo, cobros/abonos y pendiente. Si hay un sobrepago, aparece por separado. La fecha corresponde al fin del proyecto si está registrado; en otro caso, al día de emisión. Los materiales del documento no se presentan como compras reales. Este documento no es una factura ni acredita por sí solo el pago.

También puedes elegir Trabajo realizado en Presentación del PDF de un borrador; en ese caso no se inventan horas reales ni abonos de un proyecto.

## Identidad y funcionamiento

Logo obtenido de https://solucionesdemoises.es/logo-moises.webp y convertido a JPEG para incrustarlo localmente, sin cambiar composición ni colores. `brand-logo.js` conserva su procedencia. No se consulta la web al generar cada PDF ni se envían los documentos a servicios externos.

El generador conserva los importes de los presupuestos antiguos. No añade impuestos automáticamente. Las tablas largas se reparten entre páginas con encabezados repetidos y numeración.

Para actualizar la app instalada, ciérrala y vuelve a abrirla con conexión. Comprueba **Moi Finanzas 1.9.0** en Ajustes; si una pestaña sigue abierta con la versión anterior, ciérrala también. No es necesario borrar datos ni reinstalar.
