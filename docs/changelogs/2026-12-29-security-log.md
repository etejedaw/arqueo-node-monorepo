# Actividad de seguridad y contraseñas

**Released:** 2026-12-29

## Summary

La API registra lo que pasa con el acceso a cada cuenta y lo muestra en Mi cuenta → Actividad: cada persona ve lo suyo y el administrador, lo de todas. Cada evento se escribe en la misma transacción que la acción, así que no queda una acción sin registro; un rechazo se confirma antes de lanzar el error, para que un rollback no se lo lleve. La tabla guarda ids y no nombres, y al borrar una cuenta sus registros se blanquean en vez de borrarse. Junto con esto cambia la política de contraseñas, que rige al crearlas o cambiarlas y nunca al entrar.

## Highlights

- Se registran ingresos, intentos fallidos, bloqueos, reuso de refresh tokens, cambios de contraseña, sesiones y apps, y las acciones del administrador.
- Filtros por tipo y fecha, y por cuenta para el administrador.
- Los registros no se pueden editar ni borrar.
- Las contraseñas tienen de 8 a 15 caracteres, con mayúscula, minúscula, número y símbolo, y sin el nombre ni el email.

## Added

- Módulo `security-log`, con la entidad `SecurityEvent` y la tabla `security_events`.
- `GET /users/me/security-events` (permiso `activity:read`) y `GET /admin/security-events` (`security-log:read`), paginados con cursor. El primero indica si lo hizo un administrador, sin decir quién ni desde dónde.
- `SecurityLogService.erasePerson`, que blanquea los registros de una persona dentro de la transacción que borra su cuenta, incluidos los intentos fallidos con sus emails anteriores.
- Columna `users.previous_emails`, que guarda los emails que tuvo la cuenta y no sale por la API.
- `common/passwords/password-policy.ts`, con las reglas que comparten el cambio de contraseña y la generación.
- En el frontend: `ActivityPage`, `ActivityEventRow` y el componente `UiSelect`.

## Changed

- La política de contraseñas acepta símbolos y exige los cuatro tipos de carácter. Antes pedía de 8 a 15 caracteres solo alfanuméricos.
- `GeneratePasswordService` entrega siempre 15 caracteres, sorteados con `crypto.randomInt`, en vez de 8 hexadecimales.
- Los métodos de `UsersService` que escriben cuentas reciben el `EntityManager` de quien los llama, para que `AdminService` registre la acción en la misma transacción. El perfil propio usa `updateProfile`.
- Toda acción del administrador sobre una cuenta bloquea primero a los administradores activos, para que dos que actúan uno sobre el otro no se esperen entre sí.
- El decorador `@RequestOrigin` entrega la IP y el user agent juntos.
- La contraseña de los usuarios de `seed:dev` cumple la política nueva. Los ya sembrados conservan la suya.
- `docs/business-rules.md`, `docs/architecture.md` y `docs/frontend.md` recogen las reglas nuevas.

## Removed

- Decoradores `@ClientIp` y `@UserAgent`, reemplazados por `@RequestOrigin`.

## Migration

- `CreateSecurityEvents1798525000000` crea la tabla `security_events` y el tipo `security_event_type`. El registro parte vacío.
- `AddPreviousEmailsToUsers1798527000000` agrega `users.previous_emails`, vacía. Los emails cambiados antes de esta migración no se conocen.
- La API aplica ambas al arrancar. Las contraseñas existentes siguen sirviendo.

## Files of interest

- `apps/api/src/security-log/security-log.service.ts`
- `apps/api/src/security-log/entities/security-event.entity.ts`
- `apps/api/src/common/passwords/password-policy.ts`
- `apps/api/src/admin/admin.service.ts`
- `apps/api/src/auth/sessions/sessions.service.ts`
- `apps/web/src/app/features/account/activity-page/activity-page.ts`
- `apps/web/src/app/features/account/security-event-text.ts`

## Commits

- `8ea0520` — feat(auth): require mixed characters in new passwords
- `e7c20e5` — feat(security-log): add the security events with their own and admin endpoints
- `7ea2b14` — feat(admin): log the account actions and generate passwords of 15 characters
- `135af25` — feat(auth): log the logins, locks, reused tokens, password changes and closed sessions
- `ee19528` — feat(oauth): log the connected and disconnected apps
- `89e82e9` — test(security-log): cover the events, the erased accounts and the endpoints
- `733106c` — feat(web): add the select to the design system
- `02263ae` — feat(web): show the new password rules while it is written
- `22063f3` — feat(web): show the security activity in the account page
- `b50b028` — docs(api): document the security events and the password policy
- `3b3a73a` — docs(repo): add the rules of the security log and the passwords
- `604c908` — refactor(web): load the accounts of the activity filter with the users service
- `07f1d90` — feat(security-log): erase the failed logins with the previous emails of a deleted account
