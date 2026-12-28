# Reparto de entradas y salidas con un contacto

**Released:** 2026-12-27

## Summary

Una entrada se puede repartir con otra persona, y el resumen del contacto refleja quién le debe a quién. Quien anota recibió todo el dinero, así que la parte ajena se descuenta de lo que esa persona debe, al revés que en un gasto. Una entrada es toda de quien la recibe salvo que se diga lo contrario en ella: por eso la parte por defecto de una sección de ingreso deja de aplicarse. El editor muestra el resultado del reparto antes de guardar, con el mismo redondeo y tope que usa la API.

## Highlights

- El editor de una entrada pregunta quién la paga y de quién es, y muestra cómo queda.
- El editor de una salida explica en una frase cuánto paga cada uno.
- El resumen del contacto descuenta su parte de las entradas repartidas.
- El mes muestra, en una entrada que debe un contacto, solo lo que esa persona paga.

## Added

- `sectionType` en las líneas de `GET /periods/:year/:month/contacts/:contactId/summary`, para distinguir entradas de gastos.
- `IncomeShare`, `IncomeShareValue` e `IncomeOutcome` en la web, y `expenseOutcome()` para las salidas.
- `previewShare()`, que repite en la web el redondeo y el tope de la API.
- Reparto por ítem en las entradas.

## Changed

- Una fila de ingreso sin parte propia cuenta completa, sea cual sea la parte de su sección.
- El resto de una entrada se descuenta en el resumen de su contacto, salvo que sea la misma persona que la debe.
- A quien debe una entrada cuyo resto es de otra persona se le cobra el monto completo; en los demás casos, solo la parte propia.
- El editor de una salida deja de ofrecer un contacto que deba la parte propia: solo permite quitarlo si la fila ya lo tenía.
- `docs/business-rules.md` agrega las reglas del reparto y qué borra eliminar una sección. `docs/frontend.md` lista las vistas previas que repiten reglas de la API.

## Migration

- Las filas de ingreso que seguían una parte por defecto distinta del 100 % pasan a contar completas, y cambian los totales de sus meses. No hay cambio de esquema.

## Files of interest

- `apps/api/src/contact-summaries/helpers/summarize-contact.helper.ts`
- `apps/api/src/transactions/helpers/my-share.helper.ts`
- `apps/web/src/app/features/months/components/income-outcome/income-outcome.ts`
- `apps/web/src/app/features/months/components/row-editor/expense-outcome.ts`
- `apps/web/src/app/features/months/share-choice.ts`
- `docs/business-rules.md` (secciones "Los montos y la parte de cada uno" y "Las cuentas con un contacto")

## Commits

- `6d70b96` — feat(transactions): ignore the default share of income sections
- `4e47bdc` — feat(contact-summaries): subtract the contact's part of a split income and expose the section type
- `610c5bd` — docs(api): document how incomes are split with a contact
- `a41141e` — feat(web): show how much of an income is for someone else in its line
- `d0c89fc` — feat(web): preview my share with the rounding and cap of the api
- `b89ec50` — feat(web): ask in an income item whether part of it is someone else's
- `31c0998` — feat(web): split an income with a contact from the row editor
- `7db7f22` — feat(web): explain the contact's part of an income in the contact summary
- `50fb1a4` — docs(business-rules): add how incomes are split and what deleting a section removes
- `4acc684` — feat(contact-summaries): charge the whole income to its debtor when the rest belongs to someone else
- `5280fe8` — docs(business-rules): add who is charged for a split income
- `f424188` — feat(web): explain how much of a split income its debtor is charged
- `5f3db7c` — feat(web): ask who pays an income and whose it is, show how it ends up and hide items on entries with an amount
- `78f0f66` — docs(frontend): add who owes whom in an income to the previews that repeat the api
- `6a19e5d` — feat(web): show how an expense is split and stop asking who owes my part
- `1e27c37` — feat(web): show only what a contact owes in the incomes of the month
- `44fc55b` — docs(frontend): add which amount an income owed by a contact shows
- `4a56e5c` — test(web): load the es-CL locale in the expense outcome spec
