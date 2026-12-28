# Log de los errores de cliente

**Released:** 2026-12-27

## Summary

Cada respuesta `4xx` de la API deja una línea `warn` en el log. Un `401` o un `409` que saca a alguien de la sesión no dejaba rastro, así que en producción no había cómo diagnosticarlo. La línea se escribe en un middleware cuando la respuesta termina, y no en los filtros, para cubrir por igual todo lo que acaba en `4xx`. Los filtros solo recuerdan el `code` de cada respuesta en un `WeakMap`, sin agregar campos a la respuesta de Express.

## Highlights

- Una línea por error con método, ruta, status, `code`, usuario e IP: `POST /api/v1/auth/refresh 401 REFRESH_TOKEN_INVALID ip=198.51.100.7`.
- El usuario aparece solo si la request ya pasó el guard de sesión.

## Added

- `ClientErrorLogMiddleware`, aplicado a todas las rutas antes de `JsonContentTypeMiddleware`.
- `rememberErrorCode()` y `errorCodeOf()` en `response-error-codes.ts`.
- Tests del log.

## Changed

- `sendError()` recuerda el `code` antes de responder.
- `docs/architecture.md` documenta la regla en "Errores".

## Files of interest

- `apps/api/src/common/middleware/client-error-log.middleware.ts`
- `apps/api/src/common/filters/response-error-codes.ts`
- `apps/api/src/common/filters/send-error.ts`

## Commits

- `0242ec1` — feat(api): remember the code of each error response sent by the filters
- `49c8203` — feat(api): log every client error response with its code, user and ip
- `64f3355` — test(api): cover the client error log
- `40b2bd0` — docs(architecture): document the client error log
