# Crear cualquier mes y eliminar meses

**Released:** 2026-12-27

## Summary

La vista del mes permite crear cualquier mes entre 2000 y 2100, no solo el siguiente al último, y eliminar el que se está viendo. La API ya aceptaba las dos operaciones. Al ofrecer el borrado en la interfaz se corrige también que una compra en cuotas quedara cerrada al borrar el mes de su última cuota.

## Highlights

- "Otro mes" en la tira de meses, para meses anteriores y para huecos entre meses.
- "Eliminar mes" en un menú de la cabecera, con confirmación.
- Borrar el mes de la última cuota vuelve a abrir la compra.

## Added

- Diálogo para elegir mes y año. Los meses que ya existen se muestran deshabilitados, y un texto explica qué se copiará en el elegido.
- Diálogo para eliminar un mes. Después se navega al anterior más reciente o, si no hay, al siguiente.
- `unavailableMonths` y `unavailableLabel` en `UiMonthYearGrid`.

## Changed

- `DELETE /periods/:year/:month` pasa de `periods` a `months`, que coordina meses y series, porque `periods` no puede depender de `transactions`. La ruta y las respuestas son las mismas.
- "Resumen por contacto" es un botón con borde y sin flecha, para distinguirlo del menú del mes.

## Fixed

- Al borrar el mes de la última cuota la serie seguía cerrada, y la cuota no volvía al crear el mes de nuevo. La serie se reabre en la misma transacción que borra el mes. Una compra cortada antes de su última cuota sigue cerrada.
- El aviso de un mes que no existe prometía copiar asientos también en un mes anterior a todos, que nace sin ellos.

## Files of interest

- `apps/api/src/months/months.service.ts`
- `apps/api/src/transactions/series/series.service.ts`
- `apps/web/src/app/features/months/month-page/month-page.ts`
- `apps/web/src/app/features/months/components/create-month-dialog/create-month-dialog.ts`
- `apps/web/src/app/features/months/components/delete-month-dialog/delete-month-dialog.ts`
- `apps/web/src/app/features/months/month-creation-hint.ts`

## Commits

- `0425296` — feat(web): add helpers to find the closest and free months
- `544f363` — feat(web): let the month grid disable specific months
- `0599c43` — feat(web): add the request to delete a month
- `ecfa3c6` — fix(web): explain what creating a missing month really copies
- `ad1ad29` — feat(web): add the dialog to create any month
- `ae2b817` — feat(web): offer another month in the strip
- `732bf8f` — refactor(web): extract the missing month check and allow clearing the month data
- `12fa779` — feat(web): add the dialog to delete a month
- `2205ba4` — feat(web): add the actions menu to the month header
- `e667637` — feat(web): create any month and delete the one shown from the month page
- `e8dad16` — fix(months): reopen a purchase when the month of its last installment is deleted
- `52c0224` — docs(periods): document that deleting the month of the last installment reopens the purchase
- `b6e096d` — style(web): show the contact summary link as a button apart from the month menu
