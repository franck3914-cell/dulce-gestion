# 🧁 Dulce Gestión

Aplicación Android (**APK**) y **PWA mobile-first** pensada para emprendimientos de pastelería y repostería en Argentina (moneda en pesos argentinos `$`), con **actualizaciones automáticas mediante GitHub Releases**.

## Funcionalidades principales

- **Pedidos y Ventas (Reemplazo del cuaderno):** registro de pedidos con clientes, fechas, productos, ítems manuales, envíos, estados (`Pendiente`, `En preparación`, `Entregado`, `Pagado`), botón de WhatsApp y **desglose automático de cada venta** en Reposición/Insumos, Servicios, Mano de Obra y Ganancia Neta, con caja filtrable por `Hoy`, `Esta semana`, `Este mes` y `Todo`.
- **Recetas y Tabla de Precios:** costeo proporcional automático de ingredientes y packaging con porcentajes 100% editables por receta (`% Servicios`, `% Mano de obra`, `% Ganancia neta`), modo opcional de precio final manual y tabla de precios copiable.
- **Insumos (Ingredientes y Packaging separados):** catálogo inicial precargado con 73 ítems, filtro `"Falta precio ($0)"`, conversión automática (`1 kg = 1.000 gr`, `1 lt = 1.000 ml`) y actualización en cascada en recetas sin alterar pedidos cerrados.
- **Compras y Tickets:** registro de compras con foto opcional comprimida automáticamente en el navegador (`<canvas>`, máx. `600px`, JPEG `0.55`).
- **Ajustes, Respaldos y Auto-Actualización:** exportación/importación `.json`, restauración del catálogo inicial y verificador automático de nuevas versiones publicadas en GitHub Releases con descarga e instalación directa del APK.

## Descargar e instalar (Android)

Descargá el último archivo `DulceGestion-vX.Y.Z.apk` desde la sección [**Releases**](https://github.com/franck3914-cell/dulce-gestion/releases/latest) e instalalo en tu celular Android. Cuando se publique una versión nueva, la app te notificará automáticamente para actualizar encima sin perder tus datos.

## Publicar una nueva actualización

1. Actualizá la versión en `package.json` (por ejemplo `1.0.1`) o creá un tag con el formato `vX.Y.Z`:
   - Desde GitHub: ejecutá el workflow **Build & Release Android APK** manualmente indicando la nueva versión (ej. `1.0.1`), o creá un tag `v1.0.1`.
2. GitHub Actions compila automáticamente la app, la firma con la misma clave de firma y publica la nueva Release con el `.apk` adjunto.
3. Todas las apps instaladas detectan la nueva versión y ofrecen descargar e instalar la actualización con un toque.
