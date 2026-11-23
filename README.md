# Hidden & Reaction

Aplicación web para consultar cartas Hidden y Reactions posibles según la leyenda rival y llevar la cuenta de las cartas vistas.

## Desarrollo

Requiere Node.js y npm.

```sh
npm install
npm run dev
```

Para validar la compilación de producción:

```sh
npm run build
```

Las cartas y sus imágenes se cargan desde la [API comunitaria de Riftbound](https://github.com/KalimbaPro/riftbound-api), que incluye datos de Radiance procedentes de la galería oficial. Los contadores se guardan en el almacenamiento local del navegador.
