# Fecha opcional de las filas

**Released:** 2026-12-27

## Summary

Una fila puede tener fecha propia, como ya la tenían sus ítems. Es opcional, porque muchos gastos son del mes y no de un día, y no se limita al mes en que se anota. Pertenece solo a esa fila: una serie no la copia a otros meses. La parte de la web y la fecha en el resumen de un contacto están en [Secciones de entrada que debe un contacto](2026-12-27-contact-debt-sections.md).

## Highlights

- Crear y editar una fila aceptan `date` (`YYYY-MM-DD` o `null`).
- Las filas que una serie crea en otros meses nacen sin fecha, y editarla con `scope=following` no la pasa a los meses siguientes.

## Added

- Campo `date` en la entidad `Transaction`, en `CreateTransactionDto` y en `TransactionResponse`; `UpdateTransactionDto` lo admite y `null` lo borra.
- Validación con `@IsCalendarDate()`, la misma de los ítems: una fecha que no existe responde `422`.

## Changed

- La documentación Bruno de las filas y de sus ítems incluye el campo.

## Migration

- `AddDateToTransactions1798421687373` agrega `transactions.date` (`date`, admite `NULL`). Las filas existentes quedan sin fecha. La API la aplica al arrancar.

## Files of interest

- `apps/api/src/database/migrations/1798421687373-AddDateToTransactions.ts`
- `apps/api/src/transactions/entities/transaction.entity.ts`
- `apps/api/src/transactions/dto/create-transaction.dto.ts`
- `apps/api/src/transactions/series/types/series-row-copy.type.ts`

## Commits

- `ad17b82` — feat(transactions): add an optional date to the rows
