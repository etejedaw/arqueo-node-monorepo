# Enviar el resumen de un contacto por correo

**Released:** 2026-12-28

## Summary

El resumen del mes de un contacto se puede enviar a su email, además de compartirlo como imagen. El correo es HTML con el mismo contenido que la imagen y una versión en texto, y lo arma la API en el momento del envío. El contenido está escrito dos veces, en `composeSummaryEmail` y en `summaryPicture` del frontend, y cambian juntos.

## Highlights

- Botón "Enviar por correo" en el resumen, con una confirmación que muestra la dirección.
- Hasta 3 direcciones en copia, que se escriben como tags.
- Si el contacto responde, le llega a quien envió el resumen.
- Cada usuario puede hacer 10 envíos cada 15 minutos.

## Added

- `POST /periods/:year/:month/contacts/:contactId/summary/email`, con `cc` opcional en el body.
- Error `CONTACT_WITHOUT_EMAIL` (`409`). En la web, el botón de un contacto sin email queda deshabilitado y explica por qué.
- `SUMMARY_EMAIL_LIMIT`, el límite de envíos por usuario.
- Piezas del design system: `UiTooltip` y `UiEmailList`.

## Changed

- El contacto de un resumen incluye su `email` en la respuesta, también en `get_contact_summary` de MCP.
- La validación de un email en los formularios pasa a `shared/utils/email-rules.ts`, porque la usan dos features.
- `docs/business-rules.md` y `docs/architecture.md` explican quién puede enviar el resumen, las copias y el límite.

## Files of interest

- `apps/api/src/contact-summaries/contact-summaries.controller.ts`
- `apps/api/src/contact-summaries/helpers/compose-summary-email.helper.ts`
- `apps/api/src/contact-summaries/utils/render-summary-email.ts`
- `apps/api/src/common/throttling/throttling.constants.ts`
- `apps/web/src/app/features/contact-summary/components/send-summary-dialog/send-summary-dialog.ts`
- `apps/web/src/app/shared/ui/email-list/ui-email-list.ts`

## Commits

- `1186494` — feat(contact-summaries): add endpoint to email the summary to the contact
- `bc8644a` — feat(web): add tooltip component
- `ded5074` — feat(web): send the contact summary by email
- `f1bd7ba` — feat(contact-summaries): accept up to three addresses in copy when emailing the summary
- `866afe9` — feat(web): add email list input that shows each address as a tag
- `4660ab1` — feat(web): add a cc field to the dialog that emails the contact summary
- `6691a53` — feat(contact-summaries): limit the summary emails of each user
