# Secciones de entrada que debe un contacto

**Released:** 2026-12-27

## Summary

Una sección de ingreso puede indicar quién la debe, para llevar las deudas de una misma persona como filas de una sección en vez de ítems de una sola fila. Se reutiliza `defaultContactId`, que en un egreso sigue siendo quien recibe el resto y en un ingreso, donde antes no tenía efecto, pasa a ser quien debe sus filas. La fila hereda el contacto al consultar, no lo guarda: cambiarlo en la sección cambia todas las que no indican otro.

## Highlights

- El editor de una sección de entrada pregunta "¿Quién te lo tiene que pagar?".
- Cada asiento de esa sección se suma a lo que debe el contacto en su resumen del mes, salvo que indique a otra persona.
- El resumen del contacto muestra la fecha de cada asiento que la tiene.

## Added

- Selector de contacto en el editor de las secciones de entrada, y "Te debe …" en la cabecera de la sección.
- Campo `date` en las líneas del resumen de un contacto.
- Campo "Fecha (opcional)" en el editor de asientos, y la fecha en la línea del mes y en el detalle.

## Changed

- `summarizeContact()` cobra las filas de una sección de ingreso a su `contactId` o, si no tiene, al `defaultContactId` de la sección. Quien recibe el resto se compara con ese mismo deudor.
- El editor de asientos ofrece el contacto de la sección como valor heredado, y "Cómo queda" lo usa para calcular quién debe a quién.
- El mes muestra de esos asientos solo lo que paga el contacto, igual que en los que tienen contacto propio.
- `docs/business-rules.md` y la documentación Bruno describen el nuevo efecto de `defaultContactId`.

## Migration

- El esquema no cambia. Una sección de ingreso que ya tuviera `defaultContactId`, guardado hasta ahora sin efecto, empieza a cobrar sus filas a ese contacto.

## Files of interest

- `apps/api/src/contact-summaries/helpers/summarize-contact.helper.ts`
- `apps/web/src/app/features/months/components/section-editor/section-form.ts`
- `apps/web/src/app/features/months/components/section-card/section-card.ts`
- `apps/web/src/app/features/months/components/row-editor/row-editor.ts`
- `apps/web/src/app/features/months/components/transaction-line/transaction-line.ts`

## Commits

- `e62b96e` — feat(contact-summaries): charge the rows of an income section to its default contact and return their date
- `ee9253f` — feat(web): add an optional date to the entries and follow the contact that owes their section
- `2272f7e` — feat(web): choose the contact that owes an income section
- `b0a5ae0` — docs(business-rules): add the contact that owes an income section and the date of a row
