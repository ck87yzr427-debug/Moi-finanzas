# Moi Finanzas 1.7.0 — cómo utilizarlo

## Presupuestos y materiales

En **Proyectos → + Presupuesto**, añade materiales con cantidad, unidad y precio. Los asistentes siguen siendo opcionales. Al guardar verás el desglose completo. **Editar materiales y precios** permite corregir, añadir o quitar filas; guardar vuelve al detalle y mantiene disponible la edición.

Al aprobar se copia el presupuesto a un proyecto sin marcarlo como cobrado. Una edición posterior del presupuesto no cambia automáticamente el proyecto ya creado; cada uno tiene su propia edición.

## Abonos y compras de cada proyecto

Abre el proyecto y pulsa **Registrar abono**. Introduce importe, fecha y concepto. Cada abono reduce el pendiente y aparece en el historial, donde puede editarse o eliminarse.

Ejemplo: acordado 1.000 €, abonos 300 € + 200 € y materiales comprados por 150 €:

| Concepto | Resultado |
| --- | ---: |
| Cobrado | 500 € |
| Pendiente de cobrar | 500 € |
| Costes reales del proyecto | 150 € |
| Beneficio con costes registrados | 850 € |
| Caja del proyecto antes de retiradas | 350 € |

El beneficio incluye los importes pendientes de cobrar. Los materiales previstos reducen la previsión de beneficio, pero no el dinero realmente disponible. Al comprar un material, pulsa **Registrar compra**, revisa el importe pagado y guarda: se descuenta una sola vez. **Gasto / material** permite compras no previstas. Se admiten compras parciales o adicionales del mismo material como movimientos separados.

En proyectos antiguos se pide revisar qué representaba el importe inicial. Si era solo el precio acordado, elige la opción correspondiente. Si ya se había cobrado, consérvalo. Puedes corregir el cobro inicial en **Editar proyecto → Cobros anteriores** sin tocar el historial de abonos.

## Herramientas e inversión

En **Trabajo → Herramientas e inversión → Comprar herramienta**, registra nombre, importe, fecha y notas. Por defecto es una compra para el negocio en general: reduce Trabajo disponible y se suma a la inversión en herramientas. No resta al margen de cada proyecto salvo que asocies uno y elijas imputarle el coste.

También puedes marcar un gasto existente como inversión al editarlo. No se duplica la compra. Trabajo → Personal solo permite retirar dinero respaldado por la caja del proyecto y por el saldo global de Trabajo.

## Organización

- **Resumen:** cifras principales y accesos rápidos.
- **Proyectos:** presupuestos, trabajos en curso/finalizados, cobros, compras y rentabilidad desplegable.
- **Trabajo:** caja, herramientas y movimientos legibles en móvil.
- **Personal:** economía personal, separada de los cobros profesionales.
- **Ajustes:** cuenta y sincronización, copias, vehículo y diagnóstico.

## Comprobación en iPhone

1. Cierra y vuelve a abrir la PWA con conexión; inicia sesión y comprueba la versión 1.7.0 en Ajustes.
2. Crea un presupuesto de prueba, guárdalo y vuelve a editar un material y su precio.
3. Apruébalo, registra un abono y una compra; comprueba pendiente y caja.
4. Espera a la confirmación de Supabase, cierra la app y vuelve a iniciar sesión: ambos movimientos deben mantenerse.

La actualización conserva el login fresco por apertura y las copias híbridas. No hace falta ejecutar SQL ni copiar código.

