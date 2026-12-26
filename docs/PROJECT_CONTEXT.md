# Moi Finanzas — base del proyecto

PWA en español para autónomos y reformistas: preparar trabajos y materiales, presupuestar, registrar cobros y gastos, comparar previsión con resultado y separar Trabajo de Personal.

## Arquitectura que se conserva

- HTML/CSS/JavaScript sin framework pesado, publicado en GitHub Pages.
- `index.html`: pantallas, formularios, estado y sincronización.
- `finance-core.js`: cálculos puros, sin persistencia ni mutaciones.
- `finance-ui.js`: detalle de proyectos, abonos y herramientas; usa el estado y guardado existentes.
- `work-assistants.js`: Pintura, Electricidad y Pladur, opcionales y plegados dentro del presupuesto. Cargado por `supabase-config.js`.
- Supabase email/password, login fresco por apertura (`persistSession:false`). No MFA obligatorio.
- Estado JSON en `public.app_states`; RPC `get_my_app_state()` devuelve filas y `save_my_app_state(p_payload)` deriva el usuario de `auth.uid()`.
- Copia local inmediata en localStorage, IndexedDB y Cache API; Supabase es la fuente principal después del login. Dirty marker persistente y verificación tras guardar.
- Solo publishable key en frontend. Sin service_role, secretos ni datos reales en el repositorio. No hay cifrado de extremo a extremo.

## Reglas de evolución

Revisar el código vigente antes de cambiarlo. Mantener compatibilidad con datos existentes, cambios pequeños, español y experiencia móvil. Preferir desplegables y flujos progresivos a nuevas pestañas. No rehacer módulos existentes sin necesidad.

No mezclar datos entre cuentas, no indicar sincronizado sin confirmación ni sustituir una nube reciente por una copia local antigua. Un fallo de recuperación de otra cuenta mantiene la pantalla bloqueada. El inicio espera a la recuperación local antes de abrir la sincronización.

Preservar exportación/importación JSON, CSV y diagnóstico. Actualizar la caché del service worker al cambiar frontend y conservar las cachés `moi-finanzas-data-*`. Eliminar un presupuesto conserva su proyecto. Eliminar un proyecto conserva movimientos y retiradas como generales, incluido su cobro inicial anterior.

## Modelo desde 1.7.0

- `project.revenue`: precio acordado. Los ingresos extra aumentan el total acordado; los abonos no.
- Nuevos proyectos: `paymentTracking:true`, `legacyCollected:0`.
- Proyectos anteriores: mantienen su importe inicial como cobrado hasta revisión expresa. La etiqueta antigua «cobrado / acordado» era ambigua; no se inventan cobros ni se borran los ingresos anteriores.
- Abonos: movimientos `type:ingreso`, `incomeKind:payment`, asociados al proyecto.
- Otros ingresos de proyecto: `incomeKind:extra`. Los ingresos históricos sin marca conservan su tratamiento de extra.
- Pendiente: acordado + extras − cobrado, mínimo cero. Los sobrepagos se muestran aparte.
- Beneficio del proyecto: acordado + extras − costes reales imputados. Puede incluir dinero por cobrar.
- Caja del proyecto: cobrado − todas las salidas asociadas − retiradas a Personal.
- Caja de Trabajo: cobros iniciales + todos los ingresos − todos los gastos − retiradas a Personal; incluye movimientos generales y herramientas.
- Materiales previstos: `plannedItems` con ID estable; afectan a previsión. Cada compra es un único movimiento de gasto opcionalmente vinculado mediante `plannedItemId`; nunca se descuenta también la previsión de la caja. Eliminar una previsión conserva los gastos históricos.
- Herramientas: gastos `investment:true`, `costType:herramienta`. Por defecto de uso general y `projectCost:no`; pueden imputarse explícitamente a un proyecto. Es seguimiento de compras e inversión, sin amortizaciones ni cálculos fiscales.
- No hay arrays nuevos de estado ni cambios SQL/RPC. Los campos son aditivos y se exportan con el JSON; el CSV incluye tipo de ingreso, inversión e ID de material.

## Ampliación 1.8.0

- `quote-core.js` centraliza el presupuesto aditivo: mano de obra + materiales + desplazamiento; imprevistos sobre costes directos. Los importes se redondean a céntimos.
- Presupuesto: `workDescription`, `laborMode` (`time` por defecto, o `fixed`) y `laborAmount`. Proyectos de importe fijo conservan estos campos para la recomendación al editar. No cambia el acordado automáticamente.
- Al aprobar se guarda `budgetSnapshot`, `budgetSettings` y `agreedBudgetMode`; el PDF aprobado usa esa copia. El presupuesto asociado sigue editable desde el proyecto y se excluye de la lista de pendientes mientras exista el proyecto. No migrar ni ocultar presupuestos antiguos huérfanos de forma destructiva.
- Tres secciones plegables para presupuestos, proyectos en curso y finalizados. Las filas de material del presupuesto se despliegan solo para editar.
- `budget-pdf.js` genera PDF A4 localmente con `vendor/pdf-lib-1.17.1.min.js` (licencia MIT adjunta). Carga diferida, paginación y reintento tras fallo de carga. No envía documentos a servicios externos. Precache incluye generador y biblioteca.
- Guía actual: `USAGE_v180.md`. Se conservan los flujos de abonos, compras e inversión de 1.7.0 y las reglas de sincronización.

## Ampliación 1.8.1

- `revision-core.js` y `revision-ui.js` permiten cambiar el total acordado de mano de obra o sumar un extra sin registrar un ingreso. El delta se aplica a `project.revenue` y no modifica materiales, compras, movimientos ni retiradas.
- `laborRevisions` conserva motivo, fecha, importe anterior/nuevo y delta. `currentBudgetSnapshot` es el documento actualizado; `budgetSnapshot` conserva el original. Las revisiones usan la última copia acordada, independientemente de cambios posteriores en el borrador o en la previsión.
- En legado se conserva el cobro inicial anterior antes de cambiar revenue (`paymentTracking:true`, `legacyCollected` igual al cobro inicial previo). No inventar un abono por el ajuste.
- PDF sin marca en encabezado, pie o autor. El actualizado admite total acordado y muestra las diferencias del desglose en una línea de otros ajustes. El original no se recalcula con la nueva mano de obra.
- Ver `USAGE_v181.md`. Continúan vigentes las reglas de sincronización y conservación de datos.

## Ideas posteriores

Ampliar asistentes a fontanería, albañilería, reformas, sanitarios o climatización sobre el motor común, cuando se solicite. Mantener revisión manual de materiales y precios. Las recomendaciones eléctricas siguen siendo orientativas y deben verificarse según REBT/ITC aplicable, instalación, fabricante y profesional competente.

## Verificación

Ver `TESTING.md` y `USAGE_v181.md`. Las pruebas usan datos ficticios; no necesitan credenciales reales ni modifican Supabase de producción.


## Ampliación 1.9.0

- PDF técnico con tabla de materiales/cantidades/precios, marca de agua y logo original de solucionesdemoises.es incrustado localmente en brand-logo.js.
- budget-style.js normaliza b.pdfStyle: accent, secondary, font (modern/classic/technical), service, watermark, reference, address, validDays y paymentTerms. b.documentType selecciona quote/work en borradores; las descargas de proyecto eligen tipo explícitamente. Campos aditivos copiados en los snapshots y exportación JSON.
- Presentación del PDF plegable, presets de servicio, colores libres con contraste automático, vista de estilo y descarga del borrador sin guardar.
- editProjectDocument carga currentBudgetSnapshot o budgetSnapshot, nunca el borrador antiguo cuando existe acuerdo. reviseQuote aplica explícitamente diferencias de cantidades/precios/alcance al proyecto conservando el original, offsets acordados, abonos, compras e identidad de materiales. quoteRevisions guarda el snapshot previo. Actualiza previsiones sin crear movimientos y congela cobro inicial legado.
- Trabajo realizado usa el acuerdo actual y el libro de movimientos para cobrado/pendiente; no inventa horas reales. No es factura ni recibo de pago. Materiales del documento son acordados, no compras efectivas.
- SW v190 incluye estilos y marca para funcionamiento local; no altera cachés de datos, auth ni SQL/RPC. Guía: USAGE_v190.md.


## Ampliación 1.10.0

- receipt-core.js valida documentos request/received/paid, identidad de partes, importes, fechas y formato general/control de IBAN. Vincula recibos a movimientos del mismo proyecto/dirección, importe y fecha actuales. No modifica el libro contable.
- receipt-ui.js añade un diálogo de Recibos y adelantos, accesible desde PDF/presupuesto/proyecto. Los datos del documento viven en budget.paymentDocuments o project.paymentDocuments; profile opcional en settings.receiptProfile. No se escriben datos personales en archivos del repositorio.
- Desde un borrador no guardado, los documentos se mantienen en edición hasta guardar el presupuesto. Al aprobar se copian al proyecto. Cada documento conserva identidad/banco/estilo como snapshot; descargar repetidamente actualiza su ID, sin añadir movimientos.
- Guardar y preparar recibo en abonos usa el registro existente y abre el documento enlazado, sin duplicar ingreso. Cobros/pagos requieren movimiento registrado. Las solicitudes no alteran saldo ni precio.
- budget-pdf.js renderiza los tres títulos e importes del recibo, no del presupuesto. Datos de partes en dos columnas, banco opcional, firma del emisor para justificantes y marca local. SW v1100 precachea los dos módulos.
- Sigue sin cambiar auth, SQL/RPC o separación de cuentas. El diálogo se cierra al bloquearse la app y comprueba el propietario al guardar. Ver USAGE_v1100.md.

## Ampliación 1.11.0

- Recordar usuario: preferencia local `moi_login_preference_v1` con `{remember:true,email}` solo después de autenticarse, o `{remember:false}` al desactivar. Nunca contiene contraseña ni sesión. Se mantiene `persistSession:false`; el correo recordado no identifica al propietario de los datos. Login admite Enter y tolera almacenamiento de preferencias no disponible.
- Acceso a cobros desde Resumen/Trabajo mediante selector explícito de proyecto; incluye finalizados y su saldo pendiente. Abonos existentes se editan en el formulario de cobro. «Cobrar todo lo pendiente» rellena, no guarda. Datos antiguos siguen exigiendo revisión explícita.
- Gastos con importe/concepto/proyecto/fecha/categoría visibles, otros controles plegados, previsión de caja y confirmación de registro. Cancelar vuelve al proyecto. Cobros y gastos ignoran reenvíos con diálogo ya cerrado, conservan IDs al editar y usan el mismo libro de movimientos.
- Historial con búsqueda sin distinguir acentos, filtro de tipo, resumen de entradas/gastos y limpiar filtros. Fecha/proyecto en desplegable. No altera registros.
- Bloquear la sesión cierra los diálogos abiertos además de ocultar la app. Sin cambios SQL/RPC ni en el esquema de estado. SW v1110 conserva cachés de datos.
- Diagnóstico completo y mejoras pendientes: `USABILITY_REVIEW.md`. Prioridad del propietario: cobros y gastos. No confundir la revisión con telemetría real.
