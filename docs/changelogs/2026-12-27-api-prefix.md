# La API bajo el prefijo /api

**Released:** 2026-12-27

## Summary

La API y el frontend comparten origen en la imagen única, así que la frontera entre los dos pasa a ser el prefijo `/api`: todas las rutas de la API cuelgan de `/api/v1` y todo lo que queda fuera es el frontend. Con `/v1` a secas, una versión nueva de la API obligaba a tocar la exclusión del frontend y una ruta del frontend podía chocar con una versión; con `/api`, ninguna ruta del frontend choca con la API sea cual sea su versión, y Cloudflare, el service worker y el proxy de desarrollo la reconocen por un solo prefijo. Además, los e2e dejan de repetir en cada archivo que no hay migraciones pendientes.

## Highlights

- Todas las rutas de la API pasan de `/v1/...` a `/api/v1/...`.
- La cookie del refresh token pasa a `Path=/api/v1/auth`.
- Todo `/api`, incluidas las versiones que no existen y `/api` a secas, responde el `404` JSON de la API; todo lo demás es el frontend.

## Changed

- `configureApp()` registra el prefijo global `api` (`setGlobalPrefix`) antes del versionado por URI.
- `web.config.ts` excluye `/api/{*path}` del frontend servido, en vez de `/v1/{*path}`.
- `REFRESH_TOKEN_COOKIE_OPTIONS` usa `path: "/api/v1/auth"`.
- El frontend usa `environment.apiUrl = "/api/v1"`, `proxy.conf.json` reenvía todo `/api` a la API y `ngsw-config.json` excluye `/api` y `/api/**` de las navegaciones del service worker.
- La colección Bruno usa `BASE_URL` `localhost:3000/api/v1`.
- Sin `WEB_DIST_PATH`, una ruta fuera de `/api` recibe el `404` por defecto de Express: Nest cuelga su manejador de rutas inexistentes del prefijo.
- Tests de la API y del frontend con las rutas nuevas, y e2e que cubren la frontera (`/api`, `/api/v2/...`, `/v1/...` y `/apiary`).

## Fixed

- `databaseConfig` apaga el log de TypeORM cuando `NODE_ENV` es `test`. Cada archivo e2e levanta la app, que corre las migraciones al arrancar, y repetía "No migrations are pending" en la salida de Jest. En desarrollo y en producción el log de migraciones aplicadas se mantiene.

## Migration

- Los clientes externos (Bruno, Postman) cambian su URL base a `<dominio>/api/v1`.
- La cookie del refresh token cambia de ruta: las sesiones abiertas en local vuelven a iniciar sesión una vez.
- `ng serve` no recarga `proxy.conf.json` solo: hay que reiniciarlo tras actualizar.
- Ninguna ruta del frontend puede empezar con `/api`.

## Files of interest

- `apps/api/src/app.setup.ts`
- `apps/api/src/common/config/web.config.ts`
- `apps/api/src/auth/auth.constants.ts`
- `apps/api/src/common/config/database.config.ts`
- `apps/web/src/environments/environment.ts`
- `apps/web/proxy.conf.json`
- `apps/web/ngsw-config.json`
- `docs/architecture.md` (secciones "API HTTP" y "Frontend servido por la API")

## Commits

- `c0007a4` — fix(api): skip the migration log in test so e2e files do not repeat it
- `7f9ea7e` — feat(api): serve the api under the /api prefix so it never collides with frontend routes
- `da74860` — feat(web): call the api under /api/v1 and exclude /api from the proxy and the service worker
- `ec859ac` — docs(api): move the bruno collection to the /api/v1 base url
- `3339d14` — docs(architecture): document the /api prefix as the boundary between the api and the frontend
