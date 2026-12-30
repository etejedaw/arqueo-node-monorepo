# Registro de los resúmenes enviados

**Released:** 2026-12-30

## Summary

El resumen de un contacto dice cuándo y a quién se envió por última vez, y si cambió desde entonces. Cada envío guarda una huella de los datos que ve el contacto, no del correo armado, para que un cambio de diseño no haga parecer que cambiaron los resúmenes ya enviados. El registro se escribe después de que el servidor de correo acepta el mensaje, en una transacción aparte: como el correo ya no se puede deshacer, un fallo al guardarlo queda en el log y el envío se informa como exitoso.

## Highlights

- La línea aparece bajo el botón de enviar, con la fecha, el destinatario y las copias.
- Si el cambio se deshace, el aviso desaparece.
- Solo lo ve el dueño en la web: ni "Lo que debo" ni el servidor MCP lo exponen.

## Added

- Módulo `email-log`, con la entidad `LoggedEmail` y la tabla `email_log`.
- `fingerprintSummary`, que calcula la huella de un resumen. El orden de las líneas, las notas, los pagos y el nombre de la sección no la cambian.
- En el frontend: el componente `LastEmail`.

## Changed

- `GET /periods/:year/:month/contacts/:contactId/summary` suma `lastEmail`, que es `null` o `{ sentAt, to, cc, hasChanged }`.
- La página del resumen se vuelve a pedir después de enviarlo.
- `docs/business-rules.md` y `docs/architecture.md` recogen las reglas nuevas.

## Migration

- `CreateEmailLog1798591000000` crea la tabla `email_log`, vacía, y la API la aplica al arrancar. Los envíos anteriores no se conocen.
- Sus filas se borran en cascada con el contacto, el mes o la cuenta, y no impiden borrarlos.

## Files of interest

- `apps/api/src/email-log/email-log.service.ts`
- `apps/api/src/contact-summaries/contact-summaries.service.ts`
- `apps/api/src/contact-summaries/helpers/fingerprint-summary.helper.ts`
- `apps/web/src/app/features/contact-summary/components/last-email/last-email.ts`

## Commits

- `f232415` — feat(email-log): record the emails sent to a contact in a month
- `662c72e` — feat(contact-summaries): tell when a summary was last emailed and whether it changed since
- `2ed8063` — docs(contact-summaries): document the last email of a summary in the bruno collection
- `744319d` — feat(web): show when and to whom the summary of a contact was sent
- `df4d3d4` — docs(repo): add the rules of the sent summaries
- `d521f8a` — test(contact-summaries): cover what changes while a summary is being sent
