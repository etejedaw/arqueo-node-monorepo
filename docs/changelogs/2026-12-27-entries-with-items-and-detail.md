# Asientos con ítems y detalle de solo lectura

**Released:** 2026-12-27

## Summary

Un asiento tiene un monto propio o ítems, nunca los dos: así la suma de los ítems no reemplaza un monto sin que nadie lo note. Desde la web se puede crear un asiento directamente como suma de ítems, y tocarlo muestra su detalle sin campos, porque se abre mucho más para consultarlo que para cambiarlo. Además, "pagado" queda reservado a los egresos.

## Highlights

- Un asiento nuevo se anota con un solo monto o como suma de ítems.
- Cada ítem suma o descuenta.
- El detalle de un asiento es de solo lectura; editarlo es un paso aparte.
- Una fila recurrente hecha de ítems empieza en cero cada mes nuevo.

## Added

- `RowDetail`, el diálogo de detalle, e íconos y etiquetas en la línea de cada asiento.
- `409 TRANSACTION_HAS_OWN_AMOUNT` al agregar un ítem a una fila sin ítems cuyo monto no es cero, con su mensaje en la web.
- `422 VALIDATION_FAILED` en `paid` al marcar como pagada una fila de ingreso.

## Changed

- La fila que una serie recurrente crea en otro mes nace en cero si la de origen tiene ítems. Una cuota conserva su monto.
- Al borrar el último ítem, la fila queda en cero en vez de conservar la suma anterior.
- Una fila pagada que pasa a una sección de ingreso pierde la marca y su fecha, también en los meses a los que se propaga el cambio.
- Al agregar un asiento desde una sección, el editor mantiene esa sección.
- `docs/business-rules.md`, `docs/frontend.md` y la colección Bruno reflejan las reglas nuevas.

## Migration

- Los clientes que agregaban ítems a una fila con monto deben dejarla antes en cero.
- Los clientes que enviaban `paid: true` en filas de ingreso reciben `422`.

## Files of interest

- `apps/api/src/transactions/transaction-items.service.ts`
- `apps/api/src/transactions/transactions.service.ts`
- `apps/api/src/transactions/series/helpers/series-generation.helper.ts`
- `apps/web/src/app/features/months/components/row-detail/row-detail.ts`
- `apps/web/src/app/features/months/components/row-editor/row-editor.ts`
- `apps/web/src/app/features/months/components/item-form/item-form.ts`

## Commits

- `c43df44` — feat(transactions): start recurring rows made of items empty in each new month
- `67eec6f` — docs(business-rules): add that recurring rows made of items start empty and that only expenses are paid
- `fc98387` — feat(web): choose whether an item adds or subtracts
- `060af58` — feat(web): create entries made of items and keep the section they are added from
- `ea97285` — feat(web): show an entry in a read-only detail and mark its line with icons and tags
- `7622bee` — docs(frontend): add the read-only detail of an entry and remove repeated rules
- `6a9c3b7` — feat(transactions): accept paid only on expenses and clear it when a row moves to an income section
- `2d16b5f` — feat(transactions): reject items on a row with its own amount and leave it in zero without items
- `c412f30` — docs(business-rules): add that a row has its own amount or items, never both
- `0efc6a7` — feat(web): explain that an entry with its own amount cannot have items
