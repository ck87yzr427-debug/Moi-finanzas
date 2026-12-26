# Verificación de Moi Finanzas

## Pruebas automáticas

Node.js 20 o superior:

```sh
node --test tests/finance-core.test.cjs tests/sw.test.cjs tests/quote-core.test.cjs tests/revision-core.test.cjs tests/budget-style.test.cjs tests/documents.test.cjs tests/receipts.test.cjs
```

Para la prueba de navegador instala Playwright en el entorno de desarrollo y usa Chrome/Chromium. `PLAYWRIGHT_MODULE` permite indicar la ruta del paquete y `CHROME_PATH` la del navegador cuando no se detecta. También admite `NODE_PATH` para dependencias preinstaladas.

```sh
node tests/browser-smoke.cjs
```

La prueba arranca un servidor temporal en localhost y cierra servidor/navegador al terminar. Intercepta el SDK Supabase con un mock exclusivo de pruebas, bloquea solicitudes externas y utiliza dos cuentas ficticias. Nunca usa credenciales ni datos de producción. Las capturas y el reporte se escriben fuera del directorio de la app, en `../browser-smoke-artifacts`.

## Cobertura de 1.7.0

- Motor: 13 casos sobre céntimos, legado, abonos, extras, sobrepagos, compras, inversión, caja, retiradas y ausencia de mutaciones.
- Service worker: 10 casos sobre precache v170, actualización de scripts, navegación y fallback offline, preservación de la bóveda de datos y exclusión de POST/mutaciones.
- Navegador: edición repetida de presupuestos en escritorio y móvil; materiales/cantidades/precios/unidades; aprobación; abonos parciales/finales; compras; herramientas; límite de transferencias; metadatos de proyecto; revisión del cobro inicial; conversión de movimientos existentes sin duplicar; céntimos fraccionarios; cambio de proyecto durante compra; ceros de vehículo.
- Persistencia: login fresco, bloqueo, recuperación con local vacío, espejo en los tres almacenes, RPC de lectura como array, verificación de escritura, dirty marker con estados locales/remotos recientes y cambio de cuentas, incluido fallo de recuperación.

## Cobertura adicional de 1.8.0

Total: 58 comprobaciones. Motor financiero: 13; presupuesto y PDF: 7; caché: 14; navegador: 24.

Presupuesto aditivo con mano de obra fija o por tiempo, redondeo, PDF A4 y paginación, reintento de descarga, secciones plegadas, materiales compactos, aprobación automática sin duplicados, PDF aprobado inmutable, finalización y eliminación desde la lista. Se mantienen todos los casos de 1.7.0. La caché ahora usa v180 e incluye los archivos de PDF para su uso tras descargarlos.

El navegador genera `presupuesto-ejemplo.pdf` y `presupuesto-aprobado.pdf` con datos ficticios en la carpeta de artefactos. Revisar su texto y renderizar con Poppler al cambiar el generador; se verificaron trabajos, acentos, duración, importes, márgenes y saltos de página.

## Cobertura adicional de 1.8.1

70 comprobaciones: 44 de módulos y 26 de navegador. Se añaden seis casos del motor de revisiones, caché online/offline de los dos módulos nuevos y recorridos de revisión en escritorio y móvil: nuevo total de 500 €, extra posterior, cancelación, recarga y conservación de materiales, recibos y PDF original. Los PDF descargados en las pruebas tienen encabezado sin marca, mano de obra revisada y el total acordado correcto.

## Límites

La emulación móvil usa Chromium, no Safari en un iPhone físico. Supabase está simulado en pruebas: la política SQL publicada y las credenciales públicas no se modifican. Las pruebas del service worker usan mocks; no equivalen a instalar la PWA ni a comprobar descargas HTTP de iconos. Completar la comprobación manual de `USAGE_v170.md` en el dispositivo habitual.

## Referencias de interfaz

Se mantienen los controles nativos de [diálogos](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog) y [secciones desplegables](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/details). Los botones de acción dentro de formularios declaran su tipo para evitar cierres o envíos involuntarios.


## Cobertura de 1.9.0

58 pruebas de módulos y 28 recorridos de navegador (86 en total). Incluyen normalización y contraste del estilo; revisión completa del documento con conservación del original, offset acordado, pagos y legado; PDF con las tres tipografías y logo incrustado; tablas extensas e incluso un material que ocupa varias páginas; dependencias nuevas en caché.

Los recorridos nuevos en escritorio/móvil verifican editar el acuerdo vigente tras una revisión de mano de obra, cantidades y precios decimales, estilo por documento, vista previa sin guardar/cerrar, confirmación y cancelación, conservación de compras/abonos, PDF original y de trabajo realizado, y persistencia después de recargar.

Se revisaron visualmente PDF A4 de presupuesto y trabajo con datos ficticios y siete páginas de prueba de materiales. Extracción de texto adicional confirma encabezados, importes, límites de página y que Trabajo realizado no usa el encabezado Presupuesto. Chromium emulado y Supabase simulado; no sustituye una comprobación en Safari/iPhone real.


## Cobertura de 1.10.0

68 pruebas de módulos y 31 recorridos de navegador (99 comprobaciones). Añade formato/control de IBAN con cuenta sintética, datos obligatorios, fechas/importe inválidos, vinculación estricta al proyecto y al movimiento, rechazo de cobro eliminado/modificado, títulos PDF y paginación.

En escritorio y móvil emulado: solicitud sin modificar saldos, validación de IBAN, perfil recordado, registro de abono y preparación del recibo, redescarga sin duplicar movimientos, pago saliente sin reutilizar la cuenta propia, persistencia tras recargar, recibo desde presupuesto no guardado sin perder edición y copia al aprobar. Todas las identidades y cuentas son ficticias y Supabase se simula.

Revisión visual y extracción de texto de solicitud/recibo A4: logo, datos de las partes, importe parcial, IBAN visible, separación de pendiente/recibido, márgenes y numeración. No se ha realizado ninguna transferencia ni consulta a bancos.

## Cobertura de 1.11.0

68 comprobaciones de módulos y 36 recorridos de navegador (104 en total). Nuevos casos: recuerdo del correo tras recarga, Enter, error de credenciales que no reemplaza el correo válido, desactivación persistente, cambio de cuenta, cierre de sesión y almacenamiento de preferencias no disponible. Se comprueba contraseña vacía y login obligatorio al recargar.

En escritorio y móvil emulado: cobro directo, proyecto finalizado en el selector, edición del mismo abono sin duplicado, relleno del saldo pendiente, compra con previsión de caja, cancelación con regreso al proyecto, búsqueda por concepto/cliente sin acentos y combinación de filtros. Se prueban segundo envío del formulario cerrado, estado sin proyectos y cierre de diálogos al perder la sesión.

Las pruebas anteriores siguen verificando previsiones frente a gastos reales, inversión única, metadata, legado, conservación de recibos/documentos y separación entre cuentas. Capturas revisadas: `daily-payment-*`, `daily-expense-*` y `daily-history-*` en la carpeta de artefactos del navegador. Se usa Chromium con Supabase simulado; falta validación de teclado y PWA en Safari/iPhone real.
