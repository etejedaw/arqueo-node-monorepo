# Versiones y pagos del resumen de un contacto

**Released:** 2026-12-31

## Summary

Cada resumen que se envía por correo o se comparte como imagen queda guardado como una versión numerada, y el dueño puede marcar cuál pagó el contacto. Si las cuentas cambian después, el resumen dice cuánto falta. El contenido de la versión se guarda en `jsonb`, copiado campo por campo, para poder mostrar lo que el contacto vio aunque los asientos cambien. El pago es un registro con monto y no una marca en la versión: el monto es el total de la versión menos lo ya pagado, así que cubrir una diferencia suma un segundo pago sin perder el primero.

## Highlights

- Un resumen que vuelve a ser igual a uno ya guardado reutiliza su versión y conserva su número.
- Marcar y deshacer pagos funciona también con el mes cerrado, y con un contacto desactivado o sin email.
- El cliente indica qué pagó con la `revision` del resumen: si cambió mientras lo miraba, la API responde `409` en vez de marcar algo que no vio.
- Solo lo ve el dueño en la web: ni el correo, ni la imagen, ni "Lo que debo", ni el servidor MCP lo exponen.

## Added

- Módulo `summary-versions`, con las entidades `SummaryVersion` y `SummaryPayment`.
- `GET /periods/:year/:month/contacts/:contactId/summary/history`: versiones, envíos y pagos.
- `GET .../summary/versions/:number`: el contenido guardado de una versión.
- `POST .../summary/versions`: guarda el resumen actual como versión. La web lo usa al compartir la imagen.
- `POST .../summary/payments` y `DELETE .../summary/payments/:paymentId`: marcar una versión como pagada y deshacer el último pago.
- Errores `SUMMARY_CHANGED`, `SUMMARY_ALREADY_PAID`, `PAYMENT_NOT_LATEST`, `PAYMENT_NOT_FOUND` y `SUMMARY_VERSION_NOT_FOUND`.
- En el frontend: el estado de pago, el historial y los diálogos para marcar un pago, deshacerlo y ver una versión.

## Changed

- `GET /periods/:year/:month/contact-summaries` suma `payment` a cada contacto, con `status`, `paid` y `pending`.
- `GET .../contacts/:contactId/summary` suma `payment` y `revision`, y `lastEmail` suma `version`.
- El envío y su versión se guardan juntos, en `SummaryHistoryService`. Como antes, si el registro falla el envío se informa como exitoso.
- Escribir en el historial bloquea al usuario, al contacto y al mes, en ese orden, para que dos requests simultáneos no repitan un número de versión ni un pago.
- `docs/business-rules.md` y `docs/architecture.md` recogen las reglas nuevas.

## Migration

- `CreateSummaryVersions1798756356061` crea `summary_versions` y `summary_payments`, y agrega `version_id` a `email_log`. La API la aplica al arrancar.
- Los envíos anteriores quedan sin versión, porque su contenido no se guardó.
- Borrar un mes borra sus versiones y sus pagos. Un contacto con pagos no se puede eliminar; las versiones y los envíos no lo impiden.

## Files of interest

- `apps/api/src/contact-summaries/summary-history.service.ts`
- `apps/api/src/summary-versions/summary-versions.service.ts`
- `apps/api/src/summary-versions/summary-payments.service.ts`
- `apps/api/src/summary-versions/helpers/content-of-summary.helper.ts`
- `apps/web/src/app/features/contact-summary/payment-choices.ts`
- `apps/web/src/app/features/contact-summary/components/history-timeline/history-timeline.ts`

## Commits

- `6f814f8` — feat(summary-versions): save the versions of a summary and their payments
- `266ae70` — feat(contacts): lock a contact and its month to write the history of a summary
- `49a7810` — feat(contact-summaries): keep the versions sent to a contact and mark which ones were paid
- `374bbd6` — docs(contact-summaries): document the history and the payments of a summary in the bruno collection
- `5c08f12` — docs(repo): add the rules of the versions and the payments of a summary
- `316f955` — feat(contact-summaries): add the payment, version and history requests to the web
- `da8d31b` — feat(web): translate the errors of the summary payments
- `21a8533` — refactor(contact-summaries): share the day format of the summary events
- `ca1d690` — refactor(contact-summaries): let the summary lines show saved versions
- `950fa30` — feat(contact-summaries): show the payment state in the contacts of the month
- `096dd97` — feat(contact-summaries): add the dialog to mark a summary as paid
- `94645e8` — feat(contact-summaries): add the dialog to undo the last payment
- `7ee77ab` — feat(contact-summaries): add the dialog to read a saved version
- `98a9682` — feat(contact-summaries): add the timeline of sent and paid versions
- `f52d3f1` — feat(contact-summaries): show payments and history in the summary page
- `6a961c8` — test(contact-summaries): cover payments, history and saving shared summaries
