# Carrito

App para tablet Android (carrito de comida). Funciona sin internet y guarda todo en la tablet. Con wifi, sube reportes y copias a Google Drive.

## Estructura

- `index.html`, `css/estilos.css`: pantallas.
- `js/catalogo.js`: insumos, productos y recetas (generado desde la planilla v5).
- `js/db.js`: base local (IndexedDB), solo altas.
- `js/app.js`: pantallas Pedidos, Ingreso, Reporte y Copia, y el menú Stock.
- `js/xlsx.js`: genera el Excel dentro del navegador.
- `js/drive.js`: subida a Google Drive.
- `sw.js`, `manifest.webmanifest`: instalación y uso sin wifi.
- `config.example.js`: modelo del Client ID. Copiarlo como `config.js` y pegar el ID.

## Cómo se usa

- La app abre siempre en **Pedidos**.
- Arriba a la izquierda, el botón **Stock ▾** abre un menú: *Ingreso de mercadería*, *Reporte del día* y *← Volver a Pedidos*.
- La copia de seguridad (exportar y restaurar) está en *Reporte del día*.

## Cambiar precios u ocultar productos

- Los precios están en `js/catalogo.js` (campo `precio`). Las ventas ya hechas guardan su precio y no cambian.
- Para sacar un producto o insumo de la pantalla, agregale `"activo": false`. No lo borres: si ya tuvo ventas o ingresos, la app los necesita.
- Después de cualquier cambio, subí en 1 el número de `js/version.js`. La tablet baja la versión nueva sola al abrir la app con wifi. La versión que tiene se ve al final del menú Stock.

## Configurar Drive

1. Copiá `config.example.js` como `config.js` y pegá tu Client ID.
2. Publicá el proyecto en GitHub Pages (Settings → Pages).
3. Abrí la app desde la tablet y tocá **Conectar Drive**. Pedí permiso solo para los archivos que crea la app.

## Instalar en la tablet

1. Abrí la dirección de GitHub Pages en Chrome, con wifi.
2. Menú de Chrome → **Agregar a pantalla de inicio** (o *Instalar app*).
3. Dejá la tablet conectada un rato para que guarde la versión sin conexión.

## Actualizar

Subí cambios a GitHub (con `js/version.js` un número más arriba). Al abrir la app con wifi, baja la versión nueva y se recarga sola. Los datos no se tocan.

## Importante

- Los CSV de `fuentes/`, la planilla, `config.js` y los JSON de copia no se suben al repositorio.
- Publicar en GitHub Pages deja precios y recetas visibles para quien tenga la dirección.
