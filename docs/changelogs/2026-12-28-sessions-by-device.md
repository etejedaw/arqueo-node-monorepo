# Sesiones por dispositivo

**Released:** 2026-12-28

## Summary

Cada usuario ve en qué dispositivos tiene su sesión abierta y puede cerrarlos. Antes solo existían refresh tokens sueltos; ahora cada login abre una fila en `sessions`, de la que cuelgan sus refresh tokens, y el access token lleva su id (`sid`). El guard comprueba en cada request que la sesión siga abierta, así que cerrarla quita el acceso de inmediato. Sobre esa base, cambiar la contraseña pide la actual y conserva la sesión que hizo el cambio.

## Highlights

- Lista de dispositivos en Mi cuenta → Seguridad, con el navegador, el sistema y el último uso.
- Se puede cerrar un dispositivo, los demás o todos.
- Cambiar la contraseña ya no cierra la sesión actual, solo las demás.
- Los requisitos de la contraseña nueva se marcan mientras se escribe.

## Added

- Entidad `Session` y tabla `sessions`, con el user agent, el último uso, el vencimiento y `authenticatedAt`, el momento en que la sesión demostró la contraseña vigente.
- `GET /users/me/sessions`, `DELETE /users/me/sessions/:id` y `DELETE /users/me/sessions?scope=others|all`, con el error `SESSION_NOT_FOUND`.
- Error `CURRENT_PASSWORD_INCORRECT` (`400`) en el cambio de contraseña.
- Decoradores `@CurrentSessionId` y `@UserAgent`.
- Tarea diaria que borra las sesiones vencidas o sin uso.
- En el frontend: `SecurityPage`, `SessionsList`, `CloseSessionsDialog` y `PasswordRules`.

## Changed

- `PATCH /users/me/password` exige `currentPassword`. Cierra las demás sesiones en la misma transacción y sigue desconectando las apps conectadas. Lo atiende `PasswordController`, en `auth`, porque toca las sesiones y `users` no depende de `auth`.
- `JwtAuthGuard` valida la sesión del token en vez de comparar su fecha de emisión con el último cambio de contraseña.
- `POST /auth/logout` borra la sesión completa: su access token también deja de servir, aunque el refresh token enviado ya se hubiera rotado.
- La rotación bloquea en el orden usuario → sesión → token.
- `SessionsModule` es global, para que el guard funcione en cualquier módulo.
- `docs/business-rules.md`, `docs/architecture.md` y `docs/frontend.md` recogen las reglas nuevas.

## Removed

- Columnas `user_id` y `session_expires_at` de `refresh_tokens`; esos datos están ahora en `sessions`.
- El aviso del login que explicaba el cierre de todas las sesiones tras cambiar la contraseña.

## Migration

- `CreateSessions1798491770341` crea `sessions`, agrupa en ella los refresh tokens existentes y agrega `refresh_tokens.session_id`. Las sesiones abiertas se conservan y salen como "Dispositivo desconocido" hasta su siguiente refresh. La API la aplica al arrancar.
- Los access tokens emitidos antes no llevan `sid` y responden `401`; el frontend los renueva solo con su refresh token.
- Quien llame a `PATCH /users/me/password` por su cuenta tiene que enviar `currentPassword`.

## Files of interest

- `apps/api/src/auth/sessions/sessions.service.ts`
- `apps/api/src/auth/sessions/sessions.controller.ts`
- `apps/api/src/auth/password.controller.ts`
- `apps/api/src/auth/guards/jwt-auth.guard.ts`
- `apps/web/src/app/features/account/components/sessions-list/sessions-list.ts`
- `apps/web/src/app/features/account/components/password-form/password-form.ts`

## Commits

- `2a51ce5` — feat(auth): track sessions by device, let users close them and keep the current one when the password changes
- `82d1827` — docs(auth): document sessions by device and the current password in the bruno collection
- `28c66c4` — docs(repo): add the rules of sessions by device
- `797d47c` — feat(web): ask for the current password and check the rules of the new one while typing
- `ef2da49` — feat(web): list the devices with an open session and close them
