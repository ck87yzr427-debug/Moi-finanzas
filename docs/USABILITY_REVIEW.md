# Revisión de uso — Moi Finanzas 1.11.0

26 de diciembre de 2026. Prioridad indicada por el propietario: **registrar cobros y gastos**.

## Diagnóstico

La app permite llevar el trabajo completo, pero obliga a conocer demasiado su organización interna. Una misma tarea pasa por presupuestos, proyectos, movimientos y documentos, con botones parecidos que actúan sobre cosas diferentes. El problema principal es la cantidad de decisiones y cambios de contexto que se exigen para tareas frecuentes.

La solución recomendada es organizar la experiencia alrededor de cuatro preguntas: **qué trabajo estoy haciendo, cuánto he cobrado, cuánto he gastado y qué tengo que hacer después**. Conviene conservar los cálculos y datos existentes y simplificar la interacción por etapas.

## Alcance y método

Revisión del código y de los recorridos de acceso, resumen, presupuestos, aprobación, proyectos, compras, abonos, herramientas, Trabajo/Personal, documentos, cierre y ajustes. Se recorrieron casos de prueba con datos ficticios en Chromium de escritorio y móvil de 390 px, incluidos los flujos anteriores de PDF y recibos. Se inspeccionaron capturas de cobro, gasto e historial.

No se han consultado movimientos reales, credenciales ni estadísticas de uso. No hay medición de tiempos con el propietario ni prueba en un iPhone físico. Las prioridades siguientes son una evaluación de la interfaz y del comportamiento verificable, junto con la dificultad comunicada por el propietario; no una afirmación de que todos los usuarios cometan esos errores.

## Cambios realizados ahora

| Obstáculo observado | Cambio en 1.11.0 | Resultado esperado |
|---|---|---|
| El correo se introduce de nuevo en cada apertura. | «Recordar mi usuario en este dispositivo», activado inicialmente. Solo se guarda el correo tras un acceso válido; se puede desactivar. Enter permite entrar. | Menos escritura al volver a abrir. La contraseña sigue siendo necesaria. |
| El cobro se encuentra dentro del detalle del proyecto. | «+ Cobro» en Resumen y Trabajo, con selector explícito de proyecto, cliente y pendiente; incluye trabajos finalizados. | Registrar desde la pantalla habitual sin recorrer las secciones de proyectos. No se elige un proyecto arbitrario. |
| El gasto habitual presenta tipo, imputación, inversión y notas al mismo nivel que importe y concepto. | Primera vista: proyecto, importe, concepto, fecha y categoría. Imputación, tipo, inversión y notas en «Más opciones». | Menos decisiones visibles. Se conservan las posibilidades anteriores. |
| No queda claro qué cambia al guardar un gasto. | Previsión de caja del proyecto y explicación de si afecta al beneficio. Confirmación después de guardar. | Comprender el efecto antes de confirmar y localizar dónde se registró. |
| Editar un abono abre el formulario genérico de movimientos. | Los abonos de proyecto se editan en el mismo formulario de cobros, con importe anterior y pendiente recalculado. | Evitar convertir por error un abono en un ingreso extra. Conserva el ID del movimiento. |
| Para liquidar el trabajo hay que copiar el saldo pendiente. | Botón «Cobrar todo lo pendiente». En datos antiguos exige revisar primero el cobro anterior. | Rellenar el importe sin calcularlo aparte. El guardado sigue siendo explícito. |
| El historial solo filtra por fechas y proyecto. | Búsqueda por concepto, categoría, notas, proyecto o cliente, sin distinguir acentos. Filtro de cobros, gastos o herramientas; resumen de entradas/gastos y limpiar filtros. | Encontrar una compra o un cobro y corregirlo con menos recorrido. |
| Cancelar un gasto de proyecto cierra el formulario sin volver a su detalle. | Cancelar y Escape regresan al proyecto sin guardar. | Mantener el contexto del trabajo. |
| Los diálogos se sitúan fuera del contenedor que se oculta al bloquear la sesión. | Al bloquear se cierran los diálogos abiertos. | Evitar que quede visible una ficha o formulario financiero tras perder la sesión. |
| Un segundo evento de envío podría reutilizar el formulario recién cerrado. | Cobros y gastos solo procesan el envío con su diálogo abierto. | Un envío repetido no añade un segundo movimiento. |

Estos cambios reutilizan el libro de movimientos. Un abono reduce el pendiente; no incrementa el precio acordado. Un material previsto no se paga hasta registrar la compra. Guardar o descargar un recibo no crea otro cobro. No se cambia SQL, RPC ni la separación por propietario.

## Mejoras pendientes, por prioridad

### Prioridad alta: terminar de simplificar el trabajo diario

| Área | Hallazgo y efecto | Mejora propuesta y criterio de aceptación |
|---|---|---|
| Proyecto | `projectFinanceMarkup` acumula acciones de cobros, materiales, edición, extras y varios PDF antes del historial. En móvil la información útil exige bastante desplazamiento. | Cabecera con acordado/cobrado/pendiente y dos acciones principales: Cobro y Gasto. Agrupar Documento, Cambios del acuerdo y Otras acciones en desplegables. Poder consultar los últimos movimientos sin atravesar todos los botones. |
| Ingresos generales | El nuevo acceso Cobro resuelve los pagos de proyecto. Un ingreso sin proyecto todavía pasa por Gasto → Más opciones → Tipo. | Añadir en ese acceso una opción explícita «Otro ingreso de Trabajo», manteniendo separados los cobros de cliente y los ajustes al acuerdo. |
| Presupuesto y acuerdo | Existen borrador de origen, copia aprobada, acuerdo actualizado y previsión del proyecto. Todos pueden tener datos similares con consecuencias distintas. | Identificar claramente «Borrador», «Acuerdo vigente» y «Original»; ofrecer una sola entrada principal para cambiar lo acordado, con resumen del cambio antes de guardar. Conservar todas las copias anteriores. |
| Cobro frente a extra | En opciones avanzadas sigue existiendo «trabajo extra cobrado», que cambia simultáneamente el acordado y el cobrado. | Guiar por dos acciones distintas: acordar un cambio de precio y registrar su pago. Mantener la compatibilidad con los ingresos extra históricos y su edición. |
| Gastos con recibos emitidos | Modificar un movimiento puede dejar desactualizado un recibo guardado. El generador lo detecta al descargar, pero la edición del movimiento no lo anticipa. | Avisar antes de guardar si hay recibos afectados y ofrecer revisarlos después. No modificar silenciosamente un documento ya entregado. |
| Pendientes de cobro | El resumen muestra el total pendiente, pero los proyectos finalizados pueden seguir pendientes y quedar en la sección cerrada. | Lista «Por cobrar» con trabajos activos y finalizados, ordenada por pendiente o vencimiento cuando se haya definido. Cerrar un proyecto no debe equivaler a cobrarlo. |
| Búsqueda de trabajos | `renderProjects` y `renderBudgets` no ofrecen búsqueda común por nombre o cliente. | Buscador de presupuestos/proyectos y filtros de estado, con estados vacíos que expliquen el filtro activo. Encontrar un trabajo antiguo sin abrir toda la lista. |
| Guardado y conexión | El detalle técnico de sincronización vive en Ajustes; «registrado» confirma la operación local, no garantiza que ya haya llegado a Supabase. | Indicador breve y global: «En este dispositivo», «Sincronizando», «Sincronizado» o «Pendiente por conexión». Mostrar confirmado solo tras verificar la nube. |

### Prioridad media: menos repetición y menos riesgo de perder trabajo

| Área | Hallazgo y efecto | Mejora propuesta y criterio de aceptación |
|---|---|---|
| Formulario de presupuesto | Datos del trabajo, tiempo, desplazamiento, materiales y presentación conviven en un formulario largo. | Bloques progresivos: Trabajo y cliente → Mano de obra/materiales → Revisión y documento. Resumen del total siempre accesible. Evitar pasos obligatorios si no hay desplazamiento o materiales. |
| Borradores sin guardar | Los formularios conservan cambios en memoria mientras se editan, pero una recarga o un cierre pueden perder el trabajo aún no guardado. | Aviso de cambios sin guardar o borrador temporal por usuario y registro. Recuperar sin sobreescribir acuerdos ni crear registros duplicados. |
| Clientes | El nombre aparece en cada trabajo; los datos completos para recibos se rellenan en documentos. No existe una libreta de clientes compartida. | Ficha reutilizable de cliente con autocompletado. Copiar sus datos al documento como snapshot para que editar la ficha no cambie documentos anteriores. |
| Gastos recurrentes | Gasolina, aparcamiento y pequeñas compras requieren escribir conceptos repetidos. | Favoritos opcionales de categoría/concepto por usuario. El importe y el proyecto deben revisarse; no arrastrar silenciosamente el último proyecto. |
| Documentos | Presupuesto, trabajo realizado y recibos se abren desde distintos puntos y los documentos guardados se eligen en un selector. | Un apartado Documentos dentro del proyecto con tipo, fecha, referencia, importe y descarga. Separar visualmente solicitudes pendientes de recibos emitidos. |
| Vista previa PDF | La revisión del documento usa la descarga del borrador; no hay una vista del PDF completa integrada. | Vista previa antes de descargar o compartir, conservando el formulario. La edición de colores/tipografía ya existe y debe mantenerse por trabajo. |
| Herramientas | El tratamiento de inversión y la imputación al proyecto son opciones diferentes; no siempre es evidente por qué una herramienta reduce caja pero no beneficio del proyecto. | Preguntar «Uso general» o «Solo para este proyecto» y explicar el efecto. Mantener un único gasto y no añadir otro descuento por inversión. |
| Personal/Trabajo | El formulario avanzado de Trabajo incluye tipos heredados y la categoría Personal, mientras existe otra sección de finanzas personales. | Ofrecer rutas con intención explícita: gasto del negocio, gasto personal o retirada a Personal. Revisar los datos antiguos antes de cualquier migración. |
| Eliminación | Hay confirmaciones, pero el proyecto eliminado deja sus movimientos como generales. Eso conserva los importes, aunque puede dificultar reconocer el origen después. | Explicar antes de borrar qué se conserva; valorar archivo reversible y etiquetas de origen para los movimientos conservados. No borrar históricos en cascada. |
| Finalización | Cerrar el proyecto y registrar horas reales son acciones separadas de cobrar y emitir documentos. | Resumen de cierre: trabajos realizados, horas, gastos, pendiente y documentos. Permitir finalizar con pendiente dejando visible esa situación. |
| Navegación móvil | Diálogos largos, listas de botones y algunos formularios sin acciones visibles al desplazarse. | Extender los botones de guardado accesibles al resto de formularios, revisar foco, teclado, lectura con lector de pantalla y tamaños táctiles en Safari real. Cobro/gasto ya tienen acciones al pie. |

### Prioridad posterior: automatizar sobre una base más clara

| Área | Hallazgo y efecto | Mejora propuesta |
|---|---|---|
| Materiales y tiendas | En el código revisado no se encontró un catálogo conectado a Obramat o Leroy Merlin. Los asistentes generan materiales editables; no equivalen a precios y disponibilidad actuales de tienda. | Catálogo propio reutilizable con proveedor, referencia, unidad, fecha de precio y tienda; después evaluar una fuente autorizada. Mantener revisión del precio por Rubí, Sabadell o Vilanova. No presentar una estimación como precio confirmado. |
| Tickets de compra | El movimiento admite texto y categoría, pero no adjuntos del justificante. | Adjuntar foto o PDF al gasto. Si se incorpora lectura automática, presentar importe/fecha/proveedor para revisión antes de guardar. Requiere diseñar almacenamiento y acceso por usuario. |
| Gran volumen | Listas completas y estado JSON compartido pueden resultar pesados al crecer el historial. | Medir con cientos/miles de movimientos ficticios; paginar o cargar progresivamente antes de cambiar la arquitectura de datos. |
| Ajustes y ayuda | Diagnóstico técnico, copias, cuenta y categorías comparten sección. Las ayudas explican muchos conceptos dentro del flujo. | Separar ajustes cotidianos de mantenimiento avanzado; guía breve de primer uso y ejemplos de cobro, compra, extra e inversión. |
| Evaluación de uso | No se ha observado una sesión real del propietario ni medido el tiempo por tarea. | Sesión corta con cinco tareas habituales y datos de prueba. Registrar bloqueos, errores y necesidad de ayuda, sin incorporar telemetría ni datos personales de forma implícita. |

## Orden recomendado para continuar

1. **Hecho en 1.11.0:** acceso, cobros y gastos cotidianos, edición consistente, búsqueda del historial y regreso al proyecto.
2. **Siguiente bloque:** ficha del proyecto más corta, lista por cobrar, buscador de trabajos e indicador global de sincronización.
3. **Después:** unificar la edición del acuerdo y el centro de documentos; conservar borradores y reutilizar clientes.
4. **Finalmente:** catálogo propio, adjuntos y automatizaciones, sobre los flujos ya comprobados.

No se ha aplicado una reestructuración completa a todos los módulos en esta entrega. Las tablas distinguen lo implementado de lo propuesto para evitar alterar muchos recorridos a la vez.

## Cómo comprobar los cambios

1. Entrar con «Recordar mi usuario» activado. Cerrar y abrir: debe aparecer el correo, con contraseña vacía y datos bloqueados. Desactivarlo debe eliminar el correo guardado para la siguiente apertura.
2. En un proyecto de prueba de 100 €, registrar 40 € desde Resumen → Cobro. Debe quedar 60 € pendiente y conservarse el precio de 100 €.
3. Editar ese abono a 50 €: sigue habiendo un solo movimiento y quedan 50 € pendientes.
4. Registrar una compra de 12,50 € asociada al proyecto: caja 37,50 €, coste real 12,50 €. La previsión del material no vuelve a descontarse.
5. Buscar el gasto por concepto o cliente; filtrar solo cobros y limpiar filtros. Comprobar también un trabajo finalizado con saldo pendiente.
6. Usar «Cobrar todo lo pendiente» y revisar el importe antes de guardar. Crear el recibo si hace falta, sin añadir un segundo abono.

La suite automatizada cubre estas operaciones y los recorridos anteriores con Supabase simulado. Falta la comprobación manual de comodidad, teclado y actualización de PWA en el iPhone habitual.

## Evidencia técnica principal

- `index.html`: `gateLogin`, `doLogin`, `lockApp`, `renderDashboard`, `renderProjects`, `renderMovements`, `movementForm`, `budgetForm`, `finishProjectForm` y sincronización.
- `finance-ui.js`: `projectFinanceMarkup`, `openPaymentPicker`, `openPayment`, `updatePaymentPreview`, `updateMovementContext`, `editMovement` y `renderInvestments`.
- `receipt-ui.js` y `receipt-core.js`: documentos guardados, datos de las partes y validación del movimiento vinculado.
- `work-assistants.js`: asistentes y listas de material.
- `tests/browser-smoke.cjs`: recorridos de cuenta, cobros, gastos, historial, documentos y conservación de datos.
