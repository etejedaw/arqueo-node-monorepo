# Apps conectadas con OAuth

**Released:** 2026-12-28

## Summary

Una persona puede dar acceso a sus finanzas a una app externa, como un asistente, sin entregarle su contraseña. El servidor OAuth vive dentro de la API, en el módulo `oauth`, y usa `oidc-provider`: Arqueo se instala como una sola imagen, y un servidor de identidad aparte obligaría a cada instalación a montar otro servicio. Los tokens que emite solo sirven para el servidor MCP, y los de la sesión no sirven ahí.

## Highlights

- Pantalla que dice qué app pide acceso, de qué dominio es y a dónde se vuelve, y que deja elegir entre "Solo ver" y "Ver y modificar".
- Lista de apps conectadas en "Mi cuenta", con un botón que corta el acceso de inmediato.
- Una conexión dura 30 días. Cambiar la contraseña, o que la cuenta se desactive o se borre, la corta antes.

## Added

- Módulo `oauth`: autorización con PKCE obligatorio, emisión, renovación y revocación de tokens en `/api/oauth`, y la descripción del servidor en `/.well-known/oauth-authorization-server`.
- Clientes identificados por la URL de su documento (CIMD), sin registro previo.
- Permisos `finances:read` y `finances:write`. Quien autoriza puede negar el segundo aunque la app lo pida.
- `GET /oauth/connections` y `DELETE /oauth/connections/:id`, y la sección "Apps conectadas" de la página de cuenta.
- Página `/connect/:uid`, fuera del shell y con sesión.
- Tabla `oauth_records`, que guarda el hash de cada código y token, y una tarea diaria que borra los vencidos.
- Variable `PUBLIC_URL`, el origen con que se abre la instancia.

## Changed

- Las rutas de `/.well-known` las responde la API y no el frontend, y el proxy de desarrollo también se las envía.
- `/api/oauth` acepta formularios. El resto de la API sigue aceptando solo JSON.

## Fixed

- Desconectar una app mientras renovaba su acceso dejaba vivos los tokens nuevos. Guardar un token ahora bloquea su permiso y falla si ya no existe.

## Migration

- La migración `CreateOauthRecords1798428183395` crea la tabla `oauth_records` y no toca las existentes.
- `PUBLIC_URL` tiene que ser solo el origen, sin ruta ni `/` al final, y en producción exige `https`. Sin ella la app funciona igual, pero no se puede conectar ninguna app. Cambiarla desconecta las que ya estaban.

## Files of interest

- `apps/api/src/oauth/oauth-provider.factory.ts`
- `apps/api/src/oauth/adapters/oauth-record.adapter.ts`
- `apps/api/src/oauth/oauth.service.ts`
- `apps/api/src/oauth/oauth-connections.service.ts`
- `apps/api/src/common/config/public-url.config.ts`
- `apps/web/src/app/features/connect/connect-page/connect-page.ts`
- `apps/web/src/app/features/account/components/connected-apps/connected-apps.ts`

## Commits

- `2286b49` — build(api): add the mcp and oauth provider packages
- `94f1e6c` — feat(api): add the public url config
- `77aa8b6` — feat(oauth): add the authorization server for connected apps
- `2d037b3` — feat(web): add the page to allow or deny a connected app
- `d185cbe` — docs(oauth): document the connection endpoints
- `a94bb42` — feat(oauth): let the user choose whether a connected app can write
- `00267cc` — feat(web): choose between read and write access for a connected app
- `dbc56d1` — fix(oauth): issue no tokens for a grant that no longer exists
- `e5f747d` — feat(oauth): list the connected apps and disconnect them
- `a8da10f` — docs(oauth): document the endpoints to list and disconnect apps
- `1ae777d` — feat(web): show the connected apps in the account page and disconnect them
