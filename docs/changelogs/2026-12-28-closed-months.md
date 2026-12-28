# Cerrar y abrir meses

**Released:** 2026-12-28

## Summary

Un mes se puede cerrar para que quede de solo lectura, y abrir de nuevo cuando haga falta. El bloqueo está en la API: todo lo que escribe en un mes comprueba dentro de su transacción, con el mes bloqueado, que siga abierto, así que una edición simultánea al cierre no se cuela. Un cambio de serie hecho desde otro mes se salta los cerrados e informa cuáles.

## Highlights

- "Cerrar mes" y "Abrir mes" en el menú del mes, sin confirmación porque se puede deshacer.
- Un candado marca los meses cerrados en la tira de meses, y una etiqueta, en la cabecera.
- Escribir en un mes cerrado, también desde una app conectada, responde `409 PERIOD_CLOSED`.

## Added

- `PATCH /periods/:year/:month/close` y `PATCH /periods/:year/:month/reopen`, con el permiso `periods:update`. Repetirlos no cambia nada, tampoco la fecha de cierre.
- Columna `closed_at` en `periods`.
- `PeriodsService.assertOpen`, `findOpenForShare` y `findOpenForUpdate`. Los dos últimos reemplazan a `findOneForShare` y `findOneForUpdate`.
- `closedAt` en las respuestas de los meses y del resumen de un contacto, y en `list_months`, `create_month`, `get_month` y `get_contact_summary` del MCP.
- `closed` en `propagation`, con los meses que no se tocaron por estar cerrados.

## Changed

- `DELETE /periods/:year/:month/transactions/:id` responde `200` con `propagation` en vez de `204`, y `delete_transaction` del MCP la incluye.
- Cortar una serie con `scope=this` responde `propagation` si dejó filas en un mes cerrado.
- Un mes cerrado no se puede eliminar.
- La pantalla del mes, el detalle de un asiento y los ajustes de un contacto no ofrecen cambios en un mes cerrado.

## Migration

- `AddClosedAtToPeriods` corre sola al arrancar la API. Los meses existentes quedan abiertos.
- Un cliente que espere `204` al borrar un asiento tiene que aceptar `200`.

## Files of interest

- `apps/api/src/periods/periods.service.ts`
- `apps/api/src/transactions/series/series.service.ts`
- `apps/api/test/periods/closed-periods.e2e-spec.ts`
- `apps/web/src/app/features/months/month-page/month-page.ts`
- `docs/business-rules.md`

## Commits

- `0bf17cd` — feat(periods): close and reopen months and reject changes in the closed ones
- `0bae3b0` — feat(transactions): skip closed months when a series changes and tell which ones
- `edefe46` — feat(contact-summaries): tell when the month of a summary is closed
- `7c6535c` — feat(mcp): tell connected apps which months are closed
- `389731c` — test(periods): cover every write in a closed month
- `3ad4d31` — feat(web): close and reopen a month and show it as read-only
- `ae8fb98` — docs(api): document closed months in the Bruno collection
- `8abfb64` — docs(repo): add the rules of closed months
