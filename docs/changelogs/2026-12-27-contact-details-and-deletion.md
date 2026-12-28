# Alias, email y eliminación de contactos

**Released:** 2026-12-27

## Summary

Un contacto puede llevar alias y email, los dos opcionales, y uno desactivado se puede eliminar para siempre si no se usa en ningún mes. Antes solo se podía desactivar, para no perder lo que ya hubo. Esa razón se mantiene: las llaves foráneas que protegen las filas, secciones, repartos, series y ajustes deciden si el contacto está en uso, así que `contacts` no necesita conocer esas tablas.

## Highlights

- Alias y email editables desde la pantalla de contactos.
- `DELETE /contacts/:id` para contactos desactivados y sin uso.
- El email no se repite entre los contactos de un mismo dueño, aunque uno esté desactivado.

## Added

- Columna `alias` en `contacts`. La columna `email` ya existía, pero la API no la recibía ni la devolvía.
- Errores `CONTACT_EMAIL_ALREADY_IN_USE`, `CONTACT_STILL_ACTIVE` y `CONTACT_IN_USE`, los tres con `409`.
- Diálogo de confirmación para eliminar un contacto desactivado.

## Changed

- "Renombrar" pasa a "Editar", con nombre, alias y email. El `PATCH` lleva solo lo que cambió, y `null` vacía el alias o el email.
- Guardar un email bloquea al dueño antes de comprobar que está libre, para que dos peticiones simultáneas no lo repitan.

## Fixed

- Un contacto quedaba en uso para siempre si era el deudor de una compra que ya no tenía filas en ningún mes. Esa serie se borra junto con el contacto. Por eso el endpoint vive en `transactions`, que puede depender de `contacts` y no al revés; la ruta y las respuestas son las mismas.

## Migration

- `AddAliasToContacts1798423045128` agrega la columna `alias`, que admite nulos. Se aplica al arrancar la API.

## Files of interest

- `apps/api/src/contacts/contacts.service.ts`
- `apps/api/src/transactions/contact-removal.controller.ts`
- `apps/api/src/transactions/series/series.service.ts`
- `apps/api/src/database/migrations/1798423045128-AddAliasToContacts.ts`
- `apps/web/src/app/features/contacts/contacts-page/`
- `docs/business-rules.md`

## Commits

- `05c38b2` — feat(contacts): add alias and email to contacts and delete the deactivated ones that are not used
- `43da729` — docs(api): document the contact alias and email and the delete endpoint
- `1acb062` — feat(web): edit the alias and email of a contact and delete the deactivated ones
- `712f28d` — docs(business-rules): add the contact alias and email and when a contact can be deleted
- `d37415b` — fix(web): remove the hint that says nothing is sent to the email of a contact
- `9edf15b` — docs(contacts): stop promising that nothing is sent to the email of a contact
- `4dd3bdd` — fix(contacts): delete a contact whose purchases have no rows left in any month
- `db4dc69` — docs(contacts): document that a purchase without rows does not keep a contact in use
