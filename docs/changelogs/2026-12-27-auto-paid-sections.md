# Secciones de pago automático

**Released:** 2026-12-27

## Summary

Una sección de egreso puede marcarse como de pago automático, para gastos que se pagan solos, como los servicios con cargo a una tarjeta. Sus filas siguen contando como egreso, pero no quedan por pagar ni se marcan una por una. No se guardan como pagadas: así no se inventa una fecha de pago y cada fila conserva su marca si la sección deja de pagarse sola.

## Highlights

- Crear y editar una sección aceptan `autoPaid`, por defecto `false`.
- "Por pagar" deja fuera las filas de estas secciones.
- La web oculta las casillas de sus asientos y muestra "Pago automático".

## Added

- Campo `autoPaid` en la entidad `Section`, en `CreateSectionDto` y en `SectionResponse`; `UpdateSectionDto` lo admite.
- Copia del campo al crear un mes.
- Opción "Se paga automáticamente" en el editor de las secciones de salida.

## Changed

- `summarizeMonth()` excluye las secciones con `autoPaid` de `pendingExpenses`.
- El detalle de un asiento muestra "Pago automático" como estado.
- `docs/business-rules.md` y la documentación Bruno describen el campo. En una sección de ingreso no tiene efecto.

## Migration

- `AddAutoPaidToSections1798418719232` agrega `sections.auto_paid` (`boolean NOT NULL DEFAULT false`). Las secciones existentes quedan en `false`. La API la aplica al arrancar.

## Files of interest

- `apps/api/src/database/migrations/1798418719232-AddAutoPaidToSections.ts`
- `apps/api/src/sections/entities/section.entity.ts`
- `apps/api/src/months/helpers/summarize-month.helper.ts`
- `apps/web/src/app/features/months/components/section-card/section-card.ts`
- `apps/web/src/app/features/months/components/section-editor/section-form.ts`

## Commits

- `b92a316` — feat(sections): add autoPaid to sections
- `653171d` — feat(months): leave the rows of auto-paid sections out of the pending expenses
- `ae138a7` — feat(web): mark a section as paid automatically and hide the checks of its entries
- `4e3602a` — docs(business-rules): add the sections that are paid automatically
