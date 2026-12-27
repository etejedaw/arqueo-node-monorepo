# PWA y una sola imagen con la API y el frontend

**Released:** 2026-12-27

## Summary

El frontend pasa a ser una PWA instalable y la API lo sirve desde la misma imagen Docker, en el mismo origen. Nest entrega el build de Angular con `@nestjs/serve-static` fuera de `/v1`, con headers de caché según si el nombre del archivo lleva hash de contenido, y comprime las respuestas con gzip. Así hay un solo proceso, un solo puerto y ninguna necesidad de CORS, y la cookie del refresh token funciona sin configurar dominios. El `Dockerfile` es lo único que va a producción; el `docker-compose.yml` queda solo para desarrollo y pruebas.

## Highlights

- PWA con `@angular/pwa`: manifest, íconos de Arqueo y service worker solo en producción, que guarda el shell y nunca la API.
- Aviso "Hay una versión nueva de Arqueo" con botón para recargar, también ante un estado irrecuperable del service worker.
- La API sirve el frontend con fallback a `index.html` para las rutas de Angular, sin tocar el `404` JSON de `/v1`.
- Una sola imagen: un stage construye Angular y la imagen final lo sirve con `WEB_DIST_PATH`.

## Added

- `apps/web/ngsw-config.json`, `public/manifest.webmanifest`, íconos en `public/icons/` y `public/apple-touch-icon.png`.
- Componente `app-update-notice` (`layout/update-notice/`) sobre `SwUpdate`, con el token `PAGE_RELOADER` para probar la recarga.
- `apps/api/src/common/config/web.config.ts`: lee `WEB_DIST_PATH`, valida que haya un `index.html` y arma las opciones de `ServeStaticModule`.
- `apps/api/src/common/web/web-cache-control.ts`: sin caché para `index.html`, los archivos del service worker, el manifest y `theme.js`; `immutable` por un año para los archivos con hash; `no-cache` para el resto.
- Compresión gzip con `compression` en `configureApp()`.
- Stage `web-builder` en `apps/api/Dockerfile`.
- Tests e2e del frontend servido (caché, fallback, `404` de la API, CSP y gzip) y unit tests de la regla de caché y del config.

## Changed

- El script inline del tema pasa a `public/theme.js`, porque la CSP por defecto de helmet bloquea los scripts inline.
- La imagen fija `NODE_ENV=prod`, el valor que acepta `app.config`, en vez de `production`.
- La app de test reemplaza el loader de `ServeStaticModule` por el de Express, porque en un módulo de test el loader se elige antes de que exista el adaptador HTTP.

## Files of interest

- `apps/api/src/common/config/web.config.ts`
- `apps/api/src/common/web/web-cache-control.ts`
- `apps/api/Dockerfile`
- `apps/web/ngsw-config.json`
- `apps/web/src/app/layout/update-notice/update-notice.ts`
- `docs/architecture.md` (sección "Frontend servido por la API")
- `docs/frontend.md` (sección "PWA y producción")

## Commits

- `6e2c93d` — feat(web): make the app an installable pwa with a production service worker
- `3c58a2e` — feat(web): load the theme script from a file and link the manifest and touch icon
- `e5cb615` — feat(web): show a reload notice when a new version is ready
- `d492887` — docs(frontend): document the pwa, the version notice and the external theme script
- `e440c13` — feat(api): serve the angular build with cache headers per file
- `d82c19e` — feat(api): compress responses with gzip
- `9694643` — build(api): build the angular app into the api image
- `f1778ab` — docs(architecture): document how the api serves the frontend
- `3fd6f1b` — docs(frontend): link the pwa section to the frontend serving section of the architecture
- `b75cf8e` — fix(api): set the node env value the app config accepts in the image
- `a8ec362` — docs(architecture): state that only the dockerfile image goes to production and the compose is for development
