# Avisos por correo de una sección compartida

**Released:** 2026-12-28

## Summary

Una sección puede avisar por correo a su contacto por defecto cuando se añade o borra un asiento, o cuando cambia un monto. El correo lista los cambios y muestra la sección actualizada, solo con los asientos de ese contacto. En vez de anotar cada acción, el aviso guarda cómo estaba la sección antes del primer cambio y la compara al enviar: así cubre todas las formas de escribir un asiento, y lo que se deshace antes de enviar no se cuenta.

## Highlights

- Los cambios seguidos se agrupan: el correo sale cuando la sección lleva 5 minutos sin cambios, uno por sección. Fuera de producción la espera es de 1 minuto.
- También avisan los cambios de un ítem y los que hace una app conectada por MCP.
- El nombre, la fecha, las notas, el orden y el pago no avisan. Crear un mes y borrar una sección, tampoco.
- Un servidor de correo lento o caído no afecta el guardado: el envío se reintenta hasta 5 veces.

## Added

- Campo `notifyContact` en la entidad `Section`, en `CreateSectionDto` y en `SectionResponse`; `UpdateSectionDto` lo admite. Pide un contacto por defecto activo y con email; si no, responde `422 VALIDATION_FAILED`.
- Módulo `section-notices`, con la tabla `section_notices` y `SectionNoticesService`, que registra, toma y cierra los avisos.
- `TransactionsService.trackNotices()`, por donde pasa todo método que escribe asientos o ítems.
- `SectionNoticesMailerService` en `contact-summaries`, la tarea que cada minuto envía los avisos listos.
- Opción "Avisarle por correo a …" en el editor de la sección. Sale deshabilitada, con el motivo, si el contacto no tiene email o está desactivado.
- Ícono de correo en la cabecera de las secciones que avisan.

## Changed

- Cambiar el contacto por defecto de una sección apaga sus avisos, salvo que el mismo request los pida.
- Crear un mes copia `notifyContact` junto con el contacto, si sigue activo.
- `renderSummaryEmail()` acepta una lista de cambios y una nota al pie, para que el aviso y el resumen compartan plantilla.
- `docs/business-rules.md` suma los avisos como excepción al envío a mano, y `docs/architecture.md`, cómo se registran y por qué su FK a `contacts` sí borra en cascada.

## Migration

- `AddSectionNotices1798488000000` agrega `sections.notify_contact` (`boolean NOT NULL DEFAULT false`) y crea `section_notices`. Las secciones existentes quedan sin avisar. La API la aplica al arrancar.
- Los avisos necesitan un servidor SMTP configurado. Sin él, la opción se puede activar, pero los avisos se descartan.

## Files of interest

- `apps/api/src/section-notices/section-notices.service.ts`
- `apps/api/src/contact-summaries/section-notices-mailer.service.ts`
- `apps/api/src/contact-summaries/helpers/section-changes.helper.ts`
- `apps/api/src/common/config/section-notices.config.ts`
- `apps/web/src/app/features/months/components/section-editor/section-editor.ts`

## Commits

- `93e4a9b` — feat(sections): add the option to notify the contact and the pending notices
- `7fdc136` — feat(transactions): record a notice when the amounts of a shared section change
- `d249a57` — feat(contact-summaries): email the contact the updated section after its changes
- `7574773` — feat(web): add the switch to email the contact of a section
- `77d2ef5` — docs(sections): document notifyContact in the bruno collection
- `f539d1c` — docs(repo): add the rules of the section notices
- `387fcc0` — fix(contact-summaries): email the contact when the items change but the total does not
- `0486a23` — feat(section-notices): wait one minute instead of five outside production
- `df5a0ba` — feat(web): show a mail icon in the sections that email their contact
