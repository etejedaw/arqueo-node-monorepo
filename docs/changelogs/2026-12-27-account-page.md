# Página de la cuenta propia

**Released:** 2026-12-27

## Summary

Cada usuario puede cambiar su nombre y su contraseña desde la interfaz, en `/account`. La API ya lo permitía; faltaba la pantalla. Como cambiar la contraseña cierra todas las sesiones, el frontend limpia la suya y manda al login con un aviso que explica qué pasó.

## Highlights

- Página "Mi cuenta", a la que se entra desde el nombre del usuario en la cabecera.
- Cambio de contraseña con la política visible y el aviso de que se cierran todas las sesiones.
- Una sesión vieja ya no cierra las que se abrieron con la contraseña nueva.

## Added

- Feature `account`, con un formulario para el nombre y otro para la contraseña. El email se muestra, pero solo lo cambia el administrador.
- `updateName` y `changePassword` en `AuthService`.

## Changed

- El nombre de la cabecera es un enlace a la cuenta y se actualiza al guardar, sin recargar.
- Una respuesta de refresh que llega después de cerrarse la sesión se descarta, para que la sesión no parezca seguir abierta.

## Fixed

- Al rechazar un refresh token anterior al cambio de contraseña se borraban todos los del usuario, también el de una sesión abierta después. Ahora se borran solo los anteriores al cambio. Vale igual para el reseteo que hace el administrador.

## Files of interest

- `apps/web/src/app/features/account/`
- `apps/web/src/app/core/services/auth.ts`
- `apps/web/src/app/layout/layout.html`
- `apps/api/src/auth/sessions/sessions.service.ts`
- `docs/architecture.md`

## Commits

- `cab92d3` — feat(web): add name and password changes to the auth service
- `43d8af6` — feat(web): explain on the login page that the password changed
- `518c0fa` — feat(web): add the account page
- `bb94308` — feat(web): link the user name to the account page
- `9d73612` — fix(auth): keep the sessions opened after a password change when an old one is refreshed
- `8dd1e7e` — docs(auth): document that an old session does not close the ones opened after a password change
