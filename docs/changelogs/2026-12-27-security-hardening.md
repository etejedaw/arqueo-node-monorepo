# Endurecimiento de seguridad antes de producción

**Released:** 2026-12-27

## Summary

Antes del primer deploy, la API se endurece contra los ataques más probables sobre datos financieros: fuerza bruta en el login, enumeración de cuentas, sesiones que no vencen y configuración permisiva. Los límites de requests pasan de uno global a uno por endpoint con `@nestjs/throttler`, contados por la IP real del cliente detrás de Cloudflare y del proxy de CapRover. El login se bloquea por intentos fallidos por email e IP, compara los emails inexistentes contra un hash de relleno y abre sesiones con un vencimiento absoluto. CORS queda cerrado por defecto y las dependencias de producción quedan sin vulnerabilidades conocidas.

## Highlights

- Límites por endpoint: 300 por minuto por IP en toda la API, 5 por minuto en el login con bloqueo de 15 minutos, 30 por minuto en el refresh por dueño del token y 3 cada 15 minutos en el cambio de contraseña por usuario.
- IP del cliente: `TRUST_PROXY` (0 en desarrollo, 1 en la imagen) y `CF-Connecting-IP` solo si la request llega desde un rango de Cloudflare.
- Bloqueo del login: 3 fallos por email e IP o 20 por email sumando todas las IP bloquean una hora, exista o no la cuenta.
- Sesiones con tope de 30 días desde el login, que cada renovación del refresh token hereda.

## Added

- `apps/api/src/common/throttling/`: throttlers con nombre, trackers por IP, por dueño del refresh token y por usuario, resolución de la IP del cliente y rangos de Cloudflare. `GlobalThrottlerGuard` aplica el límite global y `RouteThrottlerGuard`, por ruta, los específicos con `Retry-After`.
- Variable `TRUST_PROXY` en `app.config.ts`, aplicada en `configureApp()`; la imagen la fija en 1.
- Módulo `auth/lockouts/`: contadores en memoria de intentos fallidos por email e IP y por email, con el intento reservado antes de verificar la clave. `LoginLockedError` responde `429` con `Retry-After`.
- Decorador `@ClientIp()` en `common/decorators/`, para que el bloqueo del login cuente la misma IP que los límites de requests.
- Columna `refresh_tokens.session_expires_at` con la migración `AddSessionExpiresAtToRefreshTokens`, que borra los refresh tokens existentes.
- Variable `REFRESH_TOKEN_SESSION_MAX_DAYS` (30 por defecto, nunca menor que `REFRESH_TOKEN_EXPIRES_IN_DAYS`).
- `auth/auth.constants.ts` con las constantes del módulo.
- Tests unitarios y e2e de los límites, de la resolución de IP, del bloqueo por email e IP, del tope de sesión y de CORS.

## Changed

- El login siempre verifica la contraseña contra un hash bcrypt, uno de relleno si el email no existe, para que el tiempo de respuesta no delate qué correos tienen cuenta.
- En `prod`, `JWT_ACCESS_SECRET` debe tener al menos 32 caracteres.
- Sin `CORS_ORIGINS`, `cors.config.ts` devuelve `origin: false` y la API no envía headers `Access-Control-Allow-*`.
- La colección Bruno documenta los límites de cada endpoint, el bloqueo del login, el hash de relleno y el tope de sesión.
- El seed de desarrollo arma su contexto con los services y las entidades que usa, sin importar módulos con controllers, así un guard nuevo no lo rompe.

## Fixed

- Dependencias de producción vulnerables (`body-parser`, `multer`, `qs`, `es-toolkit`), actualizadas con `npm audit fix --omit=dev`. El arreglo se limita a producción para no subir `typescript-eslint`, cuya versión nueva agregaba una regla que fallaba en todo el repo.

## Migration

- La migración `AddSessionExpiresAtToRefreshTokens` corre al arrancar la API y borra los refresh tokens: todos vuelven a iniciar sesión una vez.
- `REFRESH_TOKEN_SESSION_MAX_DAYS` no debe definirse vacía: sin valor hace fallar el arranque, igual que `REFRESH_TOKEN_EXPIRES_IN_DAYS`.
- Detrás de CapRover, `TRUST_PROXY` es 1; la imagen ya lo fija.

## Files of interest

- `apps/api/src/common/throttling/throttling.constants.ts`
- `apps/api/src/common/throttling/resolve-client-ip.ts`
- `apps/api/src/auth/lockouts/lockouts.service.ts`
- `apps/api/src/auth/auth.service.ts`
- `apps/api/src/auth/sessions/sessions.service.ts`
- `apps/api/src/common/config/auth.config.ts`
- `apps/api/src/common/config/cors.config.ts`
- `docs/architecture.md` (secciones "Autenticación y permisos", "Límite de requests" y "Configuración")

## Commits

- `6e4db3a` — fix(api): disable cors unless origins are configured
- `bed7e5f` — chore(deps): apply npm audit fixes to production dependencies
- `649969e` — feat(api): resolve the client ip behind the proxy and cloudflare
- `d1e6fcb` — feat(api): trust the proxy hops set in TRUST_PROXY
- `66436f0` — feat(api): limit login, refresh and password change per ip or user on top of a global limit per ip
- `9708ac0` — docs(architecture): document the request limits and how the client ip is resolved
- `4ea13b4` — docs(api): document the request limits of each endpoint
- `32fa110` — feat(config): add the session max lifetime and require a 32 character jwt secret in prod
- `697b91d` — test(config): cover the session max lifetime and the prod jwt secret length
- `68d0de3` — feat(database): add session_expires_at to refresh_tokens
- `3e9d907` — test(database): cover the session_expires_at column of refresh_tokens
- `cc5c196` — feat(sessions): cap each session at an absolute expiration from login
- `8df1b18` — test(sessions): cover the absolute session expiration and its inheritance on rotation
- `25862cb` — feat(auth): add in-memory login lockouts by email and ip
- `3368576` — test(auth): cover the login lockouts service and helpers
- `4432060` — feat(auth): lock the login after failed attempts and compare unknown emails against a dummy hash
- `8414ab9` — test(auth): cover the login lockout and the dummy hash comparison
- `7be393e` — docs(architecture): document the absolute session expiration, the login lockout and the jwt secret length
- `c7982a6` — build(deps): limit the audit fix to production dependencies and keep the lint toolchain versions
- `a53e948` — feat(auth): count login lockouts by the client ip resolved behind cloudflare
- `0bdd57a` — build(api): trust one proxy hop in the production image
- `eece0f1` — style(api): format the cors config and its e2e
- `2513595` — docs(api): document the login lockout, the dummy hash and the session cap
- `cafb7fd` — fix(api): build the dev seed context from services and entities instead of whole modules
