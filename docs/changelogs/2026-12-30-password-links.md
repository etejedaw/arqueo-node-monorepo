# Enlaces para elegir la contraseña

**Released:** 2026-12-30

## Summary

Quien olvidó su contraseña la recupera con un enlace a su email, y el reseteo del administrador envía ese mismo tipo de enlace en vez de mostrarle una contraseña. Los enlaces son un módulo propio, `password-links`, que `users` importa: `UsersService` los anula en la misma transacción que cambia la contraseña o el email o desactiva la cuenta, así ningún camino se olvida de hacerlo. Pedir un enlace responde siempre lo mismo y busca la cuenta después de responder, para no revelar si existe, ni siquiera por el tiempo.

## Highlights

- El enlace sirve una sola vez. El de recuperación dura 1 hora y el de un reseteo, 24.
- En la base queda solo el hash del token, que viaja en el fragmento de la URL para no llegar a logs ni al header `Referer`.
- Elegir la contraseña con un enlace cierra todas las sesiones y desconecta las apps.
- Sin correo configurado, el administrador resetea como antes: la contraseña se genera y se muestra una sola vez.

## Added

- Módulo `password-links`, con la entidad `PasswordLink`, la tabla `password_links` y una tarea diaria que borra los vencidos.
- `POST /auth/forgot-password`, que responde `202` exista o no la cuenta, y `MAIL_DISABLED` para cualquier email si la instancia no envía correos.
- `POST /auth/recover-password`, que responde `204`. Un enlace vencido, usado, inexistente o de una cuenta desactivada responde el mismo `INVALID_PASSWORD_LINK`.
- Throttler `password-link`, de 5 requests cada 15 minutos por IP y ruta. Además, una cuenta recibe como máximo un enlace de recuperación cada 5 minutos, sin que la respuesta lo diga.
- Eventos `password_link_requested` y `password_recovered` en el registro de seguridad.
- Error `USER_EMAIL_CHANGED`, para cuando el email de la cuenta cambia mientras se envía el enlace de un reseteo.
- En el frontend: las páginas `ForgotPassword` y `RecoverPassword`, y el enlace en el login.

## Changed

- `POST /admin/users/:id/reset-password` responde `{ emailedTo, expiresInHours }` cuando la instancia envía correos, y `{ password }` cuando no. El correo sale antes de cambiar nada: si falla, la contraseña anterior sigue sirviendo.
- Recuperar la contraseña libera el bloqueo de login de esa persona desde esa IP.
- En el frontend, `password-policy` pasa a `shared/utils/` y las reglas visibles, a `shared/ui/` como `UiPasswordRules`.
- `docs/business-rules.md`, `docs/architecture.md`, `docs/frontend.md` y el `README.md` recogen las reglas nuevas.

## Migration

- `CreatePasswordLinks1798590000000` crea la tabla `password_links` y agrega dos valores a `security_event_type`. No toca datos existentes y la API la aplica al arrancar. Revertirla no quita esos dos valores.
- Los enlaces usan `PUBLIC_URL`. En producción hay que definirla, o apuntan a `http://localhost:4200`.
- Un cliente que lea `password` en la respuesta del reseteo tiene que contemplar que no venga.

## Files of interest

- `apps/api/src/password-links/password-links.service.ts`
- `apps/api/src/auth/password-recovery.controller.ts`
- `apps/api/src/auth/password-recovery.service.ts`
- `apps/api/src/users/users.service.ts`
- `apps/api/src/admin/admin.controller.ts`
- `apps/web/src/app/features/auth/forgot-password/forgot-password.ts`
- `apps/web/src/app/features/auth/recover-password/recover-password.ts`

## Commits

- `8e7879e` — feat(password-links): add single-use links to choose a password
- `ecc658a` — feat(security-log): add the events of the password links
- `24faf48` — feat(users): revoke the password links when the password, the email or the access changes
- `6a1220f` — feat(auth): recover the password with a link sent by email
- `ae26ec8` — feat(admin): email a link when an admin resets a password
- `34b76cf` — refactor(web): share the password policy and its rules between features
- `c96c534` — feat(web): add the pages to recover the password
- `363487d` — feat(web): say where the link of a reset password was sent
- `71260e8` — docs(repo): add the rules of the password links
- `abe6cf6` — fix(web): ignore the answer of the password pages once the user left them
- `b1e48a6` — test(password-links): cover broken links, odd inputs and admins acting at the same time
