# Trabajo en Moi Finanzas

Leer `docs/PROJECT_CONTEXT.md` antes de modificar la app. Contiene los requisitos del propietario y el modelo compatible con datos históricos.

- Cambios pequeños y revisables; conservar español, interfaz móvil y asistentes plegados dentro de presupuestos.
- No cambiar login fresco (`persistSession:false`), SQL/RPC ni arquitectura híbrida por una mejora visual o financiera.
- No usar credenciales reales, no guardar datos reales de usuarios en el repositorio y no exponer secretos.
- Abonos no son extras ni aumentan el precio acordado. Material previsto y compra real nunca se descuentan dos veces. Herramientas se registran una sola vez en movimientos.
- Preservar metadatos al editar y movimientos históricos al eliminar presupuestos/proyectos/materiales.
- Actualizar versión de `sw.js` y su CORE si cambia frontend; conservar cachés de datos.
- Ejecutar las pruebas pertinentes descritas en `docs/TESTING.md`. Distinguir siempre pruebas con mocks de validación real en Supabase/iPhone.
- Al terminar explicar cambios, archivos y cómo probar; trabajar sobre el repositorio, sin pedir al propietario que copie código.

