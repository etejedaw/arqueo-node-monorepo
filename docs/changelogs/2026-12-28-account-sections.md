# Mi cuenta en secciones

**Released:** 2026-12-28

## Summary

"Mi cuenta" pasa de una sola página a cuatro secciones con URL propia: Perfil, Seguridad, Integraciones y Novedades. Además, un administrador puede cambiar su propio email desde Perfil. La regla no cambia: solo un administrador cambia emails, y el formulario usa el endpoint de administración que ya existía.

## Highlights

- Menú de secciones al costado en escritorio y arriba en celular.
- Un administrador edita su email desde la interfaz, con una confirmación antes de guardarlo.
- Para los demás, el email se muestra bloqueado.

## Added

- Rutas `/account/profile`, `/account/security`, `/account/integrations` y `/account/releases`.
- `ChangeEmailDialog`, que dice con qué email se entrará y cuál deja de servir.
- `AuthService.updateOwnAccountAsAdmin()`, que envía a `PATCH /admin/users/:id` solo lo que cambió, y `AuthService.isAdmin`, que reemplaza el cálculo que hacía `Layout`.

## Changed

- `AccountPage` queda como contenedor del menú y de la sección abierta.
- `/account` redirige a `/account/profile`, y `/releases`, a `/account/releases`.
- `ReleasesPage` se muestra dentro de "Mi cuenta", así que sus títulos bajan un nivel.

## Removed

- El texto que explicaba quién puede cambiar el email.

## Files of interest

- `apps/web/src/app/app.routes.ts`
- `apps/web/src/app/features/account/account-page/account-page.ts`
- `apps/web/src/app/features/account/components/profile-form/profile-form.ts`
- `apps/web/src/app/features/account/components/change-email-dialog/change-email-dialog.ts`

## Commits

- `723e644` — feat(web): let admins change their own email from the account page
- `4795206` — feat(web): show the email locked to those who are not admins
- `4f7bbf7` — feat(web): split the account page into profile, security, integrations and releases
