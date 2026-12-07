# Moi Finanzas 1.10.0

PWA en español para preparar presupuestos, controlar proyectos, cobros y gastos, y separar el dinero de Trabajo y Personal.

[Abrir la app](https://ck87yzr427-debug.github.io/Moi-finanzas/)

## Novedades

- Solicitudes de adelanto y recibos de cobro/pago con datos del cliente, profesional y cuenta bancaria.
- Recibos vinculados al abono/gasto registrado y guardados sin duplicar movimientos.

- Presupuesto técnico y PDF de trabajo realizado con el logo de Soluciones de Moisés.
- Colores, tipografías y descripción del servicio personalizables por documento.
- Revisión de documentos aprobados, cantidades y precios con conservación del original y cobros.

- Presupuestos con materiales, cantidades y precios visibles y editables después de guardar.
- Abonos por proyecto, pendiente de cobro y caja separados del precio acordado.
- Registro de compras desde los materiales previstos, sin descontarlos dos veces.
- Herramientas como inversión en Trabajo, con edición e historial.
- Proyectos por estado y secciones secundarias plegables para móvil.

Lee [cómo utilizar la versión 1.10.0](docs/USAGE_v1100.md), la [base del proyecto](docs/PROJECT_CONTEXT.md) y las [pruebas](docs/TESTING.md).

## Incluye
- Proyectos y trabajos.
- Ingresos y gastos asociados por proyecto.
- Beneficio real y margen.
- Control semanal por categoría.
- Cálculo de desplazamientos: km, consumo, precio del combustible y desgaste opcional.
- Beneficio previsto al preparar un presupuesto.
- Caché de recursos mediante Service Worker; el inicio requiere autenticación.
- Inicio de sesión Supabase con sesión fresca por apertura.
- Persistencia híbrida: Supabase, localStorage, IndexedDB y Cache API.
- Copia de seguridad JSON y exportación CSV.
- Iconos para iPhone/iPad y Android.
- No conecta con bancos.

## Importante
No basta con abrir `index.html` desde Archivos del iPhone. Para instalar una PWA,
debe servirse desde una web HTTPS.

## Instalación en iPhone/iPad
1. Publica esta carpeta en un hosting HTTPS.
2. Abre la URL en Safari.
3. Pulsa Compartir.
4. Pulsa “Añadir a pantalla de inicio”.
5. Abre “Moi Finanzas” desde el icono creado.

## Hosting gratuito recomendado
Puedes publicar la carpeta en GitHub Pages, Netlify o Cloudflare Pages.
