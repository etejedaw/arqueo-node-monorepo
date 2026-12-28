# Varios ítems en una llamada MCP

**Released:** 2026-12-28

## Summary

Un asistente puede agregar hasta 200 ítems a un asiento en una sola llamada, por ejemplo el detalle de un estado de cuenta, en vez de hacer una por ítem. Se guardan todos o ninguno. Las tools que agregan ítems responden un resumen y no el asiento con su detalle, porque el asistente ya tiene lo que mandó y repetírselo llena su contexto.

## Added

- Tool `add_items`, para un asiento que ya existe.
- `items` en `create_transaction`, para crear el asiento con su detalle. Solo con monto 0, porque el monto pasa a ser la suma de los ítems.
- `expectedTotal`, el total que indica la fuente: si los ítems no suman eso, no se guarda nada y responde `ITEMS_TOTAL_MISMATCH`.
- Mensajes de validación para listas.

## Changed

- `create_transaction` y `add_item` responden la cantidad de ítems y los ids nuevos, sin el detalle.
- Las instrucciones para el modelo piden mandar juntos dos o más ítems.
- `docs/architecture.md` explica por qué estas tools responden un resumen.

## Files of interest

- `apps/api/src/mcp/transaction.tools.ts`
- `apps/api/src/mcp/dto/items-input.dto.ts`
- `apps/api/src/transactions/helpers/items-batch.helper.ts`
- `apps/api/src/transactions/transaction-items.service.ts`

## Commits

- `b4052d6` — feat(mcp): add several items to a transaction in one call
- `5a7e9b7` — docs(architecture): explain why the tools that add items answer a summary
