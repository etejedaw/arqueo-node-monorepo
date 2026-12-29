# Usuarios y contactos compartidos

**Released:** 2026-12-29

## Summary

Un administrador puede crear cuentas desde la web, y cualquier usuario puede compartir un contacto suyo: quien entra con el email de ese contacto ve en solo lectura su resumen de cada mes en "Lo que debo". El contacto solo guarda que se comparte, no con qué cuenta, y la cuenta se busca por email en cada consulta. Así la respuesta no revela si existe y sirve igual para una que se cree después. Un primer diseño vinculaba el contacto con una cuenta elegida por el administrador; se reemplazó antes de publicarse, para que haya un solo mecanismo para todos. La vista reutiliza `summarizeContact`, el mismo cálculo del correo, y su respuesta deja fuera las secciones, las notas y el nombre que el dueño le puso al contacto.

## Highlights

- Pantalla de Usuarios en Mi cuenta, solo para administradores.
- La contraseña generada se muestra una sola vez, con un botón para copiarla.
- "Compartir en Arqueo" en cada contacto con email, que se puede cortar de inmediato.
- "Lo que debo" muestra el mes actual y los pasados, nunca los futuros.

## Added

- Columna `contacts.shared_by_email`, que sale en `ContactResponse` como `sharedByEmail`.
- `PUT /contacts/:id/sharing` y `DELETE /contacts/:id/sharing`, con el permiso `contacts:update`. Compartir un contacto sin email responde `409` con `CONTACT_WITHOUT_EMAIL`.
- `GET /debts`, `GET /debts/:creditorId` y `GET /debts/:creditorId/:year/:month`, con el permiso `debts:read`. Un mes o una persona que no corresponde responde `404`.
- `ContactSummariesService.findAllOfContact`, que resume varios meses de un contacto.
- En el frontend: `UsersPage` con sus diálogos, la feature `debts`, `adminGuard` y los servicios `UsersService` y `DebtsService`.

## Changed

- Cambiar el email de un contacto deja de compartirlo.
- Al crear una cuenta con el email de un contacto propio, el formulario ofrece compartirlo.
- La navegación muestra "Lo que debo" solo a quien le comparten algo. Entre 640 y 768 px, "Cerrar sesión" queda entonces solo como ícono.
- Las secciones de Mi cuenta admiten `adminOnly`.
- El mensaje de un email repetido avisa que la cuenta puede estar desactivada.
- `docs/business-rules.md` suma la sección "Lo que debo", y `docs/architecture.md` y `docs/frontend.md`, las reglas que la acompañan.

## Migration

- `AddSharedByEmailToContacts1798528000000` agrega `contacts.shared_by_email`, apagada en todos los contactos, con un `CHECK` que exige un email para compartir. La API la aplica al arrancar.

## Files of interest

- `apps/api/src/contacts/contact-sharing.service.ts`
- `apps/api/src/contact-summaries/debts.service.ts`
- `apps/api/src/contact-summaries/responses/debt.response.ts`
- `apps/web/src/app/features/account/users-page/users-page.ts`
- `apps/web/src/app/features/account/components/user-editor/user-editor.ts`
- `apps/web/src/app/features/debts/creditor-page/creditor-page.ts`
- `apps/web/src/app/features/debts/debt-view.ts`

## Commits

- `1e6e1e7` — feat(contacts): let admins link a contact with an account
- `178d0a6` — feat(contact-summaries): let linked users read their own monthly summary
- `dc22c5f` — docs(contacts): document the contact links in the bruno collection
- `0807f84` — docs(contact-summaries): document the debts in the bruno collection
- `56b76f6` — feat(web): link and unlink a contact with an account from the contacts page
- `71a0d00` — feat(web): show linked users what they owe month by month
- `5c09876` — feat(web): add the users screen for admins and the routes of the new pages
- `05a6628` — docs(repo): add the rules of the linked accounts and their debts
- `4093f4e` — refactor(contacts): replace the links with accounts by sharing a contact by email
- `ffd4f18` — docs(contacts): replace the contact links with the sharing endpoints in the bruno collection
- `271a1e9` — refactor(web): share a contact instead of linking it with an account
- `f1ccfae` — docs(repo): replace the rules of the linked accounts with the ones of sharing
