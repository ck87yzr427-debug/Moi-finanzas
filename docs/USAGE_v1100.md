# Moi Finanzas 1.10.0: recibos y adelantos

## Dónde están

- En **Presentación del PDF**, pulsa **Recibos y adelantos**. Si estás editando un presupuesto nuevo, el documento se conserva con ese borrador al guardar el presupuesto.
- En el detalle de cualquier presupuesto o proyecto también aparece **Recibos y adelantos**.
- Al registrar un abono, **Guardar y preparar recibo** registra ese abono una sola vez y abre su recibo con el importe y fecha correctos.

## Los tres documentos

1. **Solicitud de adelanto**: se prepara antes del pago. Incluye importe solicitado, concepto, fecha prevista opcional e instrucciones bancarias. No registra ingresos ni confirma haber cobrado.
2. **Recibo de cobro**: se prepara desde un proyecto y se vincula a uno de sus abonos registrados. El importe y la fecha se toman de ese movimiento. Si todavía no has registrado el abono, usa **+ Registrar abono y preparar recibo** y después **Guardar y preparar recibo**.
3. **Justificante de pago**: se vincula a un gasto del proyecto. Introduce los datos del destinatario y, si corresponde, su cuenta. Lo emites tú como pagador; no es un recibo firmado por el destinatario.

## Datos y cuenta bancaria

Puedes completar nombre/razón social, NIF o identificación, dirección y teléfono/email tanto del profesional como del cliente o destinatario. Nombre, concepto, referencia, fecha e importe son necesarios. Los demás datos de identificación son opcionales.

En **Datos bancarios**, introduce titular e IBAN, y opcionalmente entidad y BIC/SWIFT. El formulario comprueba el formato general y dígitos de control del IBAN; no verifica la titularidad ni consulta al banco. La forma de pago puede ser transferencia, efectivo, tarjeta u otra.

**Recordar mis datos y mi cuenta** es opcional: guarda esos datos en los ajustes de tu cuenta para otros documentos. Al preparar un pago saliente, se recuerda únicamente tu identidad profesional; la cuenta del destinatario no sustituye tu cuenta habitual. Los datos del cliente permanecen en el documento concreto.

Los datos se guardan mediante la misma persistencia privada de la app (estado de tu cuenta y copias locales). No se incluyen en el código público. Los PDF se generan localmente con el logo, marca de agua, colores y tipografía del trabajo.

## Guardar, descargar y volver a abrir

**Guardar y descargar PDF** conserva el documento y descarga el PDF. Descargarlo otra vez no duplica el abono ni el gasto. Usa **Documentos guardados** para volver a abrirlo o **Nuevo documento** para otro adelanto.

Si se modifica el movimiento de origen, vuelve a seleccionarlo o pulsa **Actualizar importe y fecha del movimiento** antes de descargar. Si se elimina, no se puede volver a emitir ese recibo como si el movimiento siguiera registrado.

Las solicitudes guardadas en un presupuesto se copian al proyecto al aprobarlo. Guardar o cancelar un formulario de recibos no cambia el precio acordado. Un documento preparado sobre un presupuesto sin guardar se conserva al guardar ese presupuesto; cancelar el borrador lo descarta.

Los documentos llevan títulos distintos de Presupuesto y no sustituyen una factura. La solicitud pendiente no se presenta como un pago recibido.

## Actualización

Cierra y vuelve a abrir la app con conexión. Ajustes debe indicar **1.10.0**. No borres el almacenamiento ni reinstales para actualizar.
