# Cuentas vinculadas

**Released:** 2026-12-29

## Summary

Un administrador puede crear cuentas desde la web y vincular un contacto suyo con la cuenta de esa persona, que desde entonces ve en solo lectura el resumen de cada mes en "Lo que debo". Es un vínculo y no una fusión: el contacto sigue siendo del dueño y solo apunta a la cuenta, así que desvincular no toca su historia. La vista reutiliza `summarizeContact`, el mismo cálculo del correo, y su respuesta deja fuera las secciones, las notas y el nombre que el dueño le puso al contacto.

## Highlights

- Pantalla de Usuarios en Mi cuenta, solo para administradores.
- La contraseña generada se muestra una sola vez, con un botón para copiarla.
- El vínculo se hace al crear la cuenta o después, desde Usuarios o desde Contactos, y se corta de inmediato.
- "Lo que debo" muestra el mes actual y los pasados, nunca los futuros.

## Added

- Columna `contacts.linked_user_id`, única por dueño y cuenta.
- `GET /contact-links`, `PUT /contact-links/:contactId` y `DELETE /contact-links/:contactId`, con el permiso `contact-links:manage`, solo para administradores.
- `GET /debts`, `GET /debts/:creditorId` y `GET /debts/:creditorId/:year/:month`, con el permiso `debts:read`. Un mes o una persona que no corresponde responde `404`.
- Errores `CONTACT_ALREADY_LINKED`, `ACCOUNT_ALREADY_LINKED` y `CONTACT_LINK_TO_OWN_ACCOUNT` (`409`).
- `ContactSummariesService.findAllOfContact`, que resume varios meses de un contacto.
- En el frontend: `UsersPage` con sus diálogos, la feature `debts`, `adminGuard` y los servicios `UsersService`, `ContactLinksService` y `DebtsService`.

## Changed

- La navegación muestra "Lo que debo" solo a quien está vinculado. Entre 640 y 768 px, "Cerrar sesión" queda entonces solo como ícono.
- Las secciones de Mi cuenta admiten `adminOnly`.
- El mensaje de un email repetido avisa que la cuenta puede estar desactivada.
- `docs/business-rules.md` suma la sección "Lo que debo", y `docs/architecture.md` y `docs/frontend.md`, las reglas que la acompañan.

## Migration

- `AddLinkedUserToContacts1798526000000` agrega `contacts.linked_user_id`, vacía, con su clave foránea en `ON DELETE SET NULL` y un `CHECK` que impide vincularse con la propia cuenta. La API la aplica al arrancar.

## Files of interest

- `apps/api/src/contacts/contact-links.service.ts`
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
