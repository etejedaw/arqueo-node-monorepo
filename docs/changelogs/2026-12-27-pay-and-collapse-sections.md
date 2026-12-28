# Pagar y contraer secciones completas

**Released:** 2026-12-27

## Summary

Un mes con muchas salidas se recorre y se paga más rápido: todos los asientos de una sección se marcan como pagados de una vez y las secciones se pueden contraer. El pago es una sola request y una sola transacción, en vez de una por fila. No existe la operación inversa, porque desmarcar todo borraría las fechas de pago.

## Highlights

- "Marcar todos como pagados" en el menú de cada sección de salida con asientos pendientes.
- Cada sección se contrae o expande desde su cabecera, y todas a la vez con "Expandir todo" y "Contraer todo".
- Los totales con etiqueta ya no llevan signo.

## Added

- `PATCH /periods/:year/:month/sections/:id/transactions` con `{ "paid": true }`, que responde `204`. Las filas marcadas comparten `paidAt` y las ya pagadas conservan el suyo. Una sección de ingreso responde `422`.
- `SectionTransactionsController` y `TransactionsService.payAllInSection()`, que bloquea la sección y después sus filas sin pagar.
- `CollapsedSectionsService`, que recuerda en `localStorage` las secciones contraídas por su tipo y su código, y así se mantienen de un mes a otro.
- Tests unitarios y e2e del endpoint, tests de la web y documentación Bruno.

## Changed

- `injectPaidToggle()` marca una sección completa antes de que la API responda y la revierte si falla.
- Agregar un asiento a una sección contraída la expande.
- "Total entradas", "Total salidas" y las salidas de la cabecera muestran el signo menos solo si el total es negativo.
- `docs/business-rules.md` y `docs/frontend.md` agregan las reglas del pago por sección, de las secciones contraídas y de los totales.

## Files of interest

- `apps/api/src/transactions/section-transactions.controller.ts`
- `apps/api/src/transactions/transactions.service.ts`
- `apps/web/src/app/features/months/inject-paid-toggle.ts`
- `apps/web/src/app/features/months/collapsed-sections.ts`
- `apps/web/src/app/features/months/components/section-card/section-card.ts`
- `apps/web/src/app/features/months/month-page/month-page.html`

## Commits

- `7090938` — feat(transactions): add endpoint to pay all the entries of a section
- `402aa27` — docs(business-rules): add paying a whole section at once
- `b8745f5` — feat(web): mark every entry of a section as paid with one request
- `8f05eae` — feat(web): remember the collapsed sections by their type and code
- `e125362` — feat(web): show the expenses of the month header without a sign
- `52110d9` — feat(web): report the section of a new entry when its editor closes
- `7ad890c` — feat(web): collapse sections, pay them from their menu and total the pages without a sign
- `ac8160b` — docs(frontend): add the rules of collapsed sections and unsigned totals
