# Orden y borrado de secciones

**Released:** 2026-12-27

## Summary

Las secciones de un mes se reordenan arrastrándolas y se pueden borrar junto con sus asientos. El orden se guarda completo en una sola request, que se rechaza si no coincide con las secciones actuales del mes: así dos pestañas no dejan un orden a medias. Borrar una sección con asientos sigue rechazándose salvo que se pida expresamente, porque se lleva lo anotado en ella ese mes.

## Highlights

- Arrastrar una sección dentro de su página, moverla con las flechas del teclado o con "Subir" y "Bajar" en su menú.
- El orden se ve de inmediato y se guarda con una request a la vez.
- El diálogo de borrado dice cuántos asientos se eliminan y por qué monto.
- El formulario de sección muestra solo lo que aplica a su tipo.

## Added

- `PUT /periods/:year/:month/sections/order` recibe `sectionIds` con todas las secciones del mes. Si falta, sobra o se repite alguna, responde `409 SECTION_ORDER_OUTDATED`.
- `DELETE /periods/:year/:month/sections/:id` acepta `withTransactions=true` para borrar también las filas. Sin él, una sección con filas sigue respondiendo `409 SECTION_NOT_EMPTY`.
- `PeriodsService.findOneForUpdate()`, que bloquea el mes mientras se reordena o se borra.
- `injectSectionOrder()` en la web, que aplica el orden antes de que la API responda.
- Desplazamiento de la página al arrastrar cerca de sus bordes, con `CdkScrollable` en `appPageScroller`.
- Escape cancela un arrastre en curso.
- Tests de los dos endpoints y documentación Bruno.

## Changed

- `SectionsService.remove()` recibe el usuario, el año y el mes, y bloquea el mes antes que la sección.
- El formulario de sección pregunta si los montos ya están contados en otra sección, en vez de si suman al total, y oculta la parte por defecto en las entradas.
- La página de entradas se rotula "Debe" en vez de "Deber", que es el término contable.

## Fixed

- El último orden de las secciones ya no se pierde si el mes todavía se está recargando.

## Files of interest

- `apps/api/src/sections/sections.service.ts`
- `apps/api/src/sections/dto/reorder-sections.dto.ts`
- `apps/api/src/sections/dto/delete-section.dto.ts`
- `apps/web/src/app/features/months/inject-section-order.ts`
- `apps/web/src/app/features/months/components/ledger-page/ledger-page.ts`
- `apps/web/src/app/features/months/components/delete-section-dialog/delete-section-dialog.ts`
- `docs/api/sections/Reorder Sections.yml`

## Commits

- `33d2dcc` — feat(periods): add a lookup that locks the month for update
- `cc70155` — feat(sections): save the whole order of a month and delete a section with its transactions
- `39ccf3c` — test(sections): cover the section order and the deletion with transactions
- `ee55355` — docs(api): document the section order and the deletion with transactions
- `a8f1e08` — feat(web): call the section order and the deletion with entries
- `c87c91e` — feat(web): scroll the page while dragging near its edges
- `125a6eb` — feat(web): save the section order optimistically, one request at a time
- `491e08a` — feat(web): add the move controls to the section card and align its subtotal
- `580dabb` — feat(web): drag sections within their page and explain what a section is
- `8d3bf4b` — feat(web): reorder sections in the month and delete them with their entries
- `147b980` — feat(web): simplify the section form and show only what applies to its type
- `baf219d` — test(web): cover the simplified section form
- `db5b799` — fix(web): keep the last section order when the month is still reloading
- `aecc906` — feat(web): cancel a section drag with escape and call the income side debe
- `f77f7f1` — docs(frontend): use debe as the accounting term
