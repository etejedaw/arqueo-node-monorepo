# Servidor MCP

**Released:** 2026-12-28

## Summary

Un asistente como Claude puede leer y anotar las finanzas de quien le dio permiso, a través de un servidor MCP en `/api/mcp`. El módulo `mcp` usa `@nestjs/mcp` y llama a los services, no a los endpoints. Es un adaptador de entrada, como los controllers, así que reutiliza los DTOs y las respuestas de los demás módulos: las validaciones y los campos que salen se definen una sola vez.

## Highlights

- 4 tools para leer y 13 para anotar, editar y borrar.
- Las que editan o borran van marcadas como destructivas, para que el cliente pueda pedir confirmación.
- Borrar meses, secciones o contactos y configurar las secciones sigue siendo solo de la web.

## Added

- Lectura: `list_months`, `get_month`, `list_contacts` y `get_contact_summary`.
- Asientos: `create_transaction`, `update_transaction`, `delete_transaction`, `add_item`, `update_item`, `delete_item` y `pay_section`. Crear, editar y borrar un asiento reciben el alcance de la serie.
- Meses, contactos y ajustes: `create_month`, `create_contact`, `update_contact`, `create_adjustment`, `update_adjustment` y `delete_adjustment`.
- Instrucciones para el modelo: leer el mes antes de escribir, agregar un ítem a la fila que ya existe en vez de crear otra y confirmar antes de borrar.
- `McpErrorsFilter`, que entrega al asistente el `code` y el mensaje de un error de dominio.

## Changed

- Un error de validación nombra un campo anidado por su ruta, como `transaction.amount`.
- `GlobalThrottlerGuard` cuenta el request HTTP que trae una llamada MCP, pero no la llamada otra vez.
- `docs/architecture.md` permite que `mcp` importe los DTOs, las respuestas y los tipos de otros módulos.

## Fixed

- Un texto con un carácter nulo dentro de un campo anidado respondía un error interno. Ahora responde `VALIDATION_FAILED`.

## Files of interest

- `apps/api/src/mcp/mcp.module.ts`
- `apps/api/src/mcp/mcp.constants.ts`
- `apps/api/src/mcp/read.tools.ts`
- `apps/api/src/mcp/transaction.tools.ts`
- `apps/api/src/mcp/ledger.tools.ts`
- `apps/api/src/common/pipes/request-validation.pipe.ts`

## Commits

- `09f7ab9` — feat(mcp): add the mcp server with tools to read the finances
- `60fd6ca` — docs(mcp): document the connected apps and how to connect an assistant
- `40062bc` — feat(api): name nested fields by their path in validation errors
- `dd2b2dd` — feat(mcp): add the tool to create an adjustment
- `b4bb3a5` — feat(mcp): add the tools to write transactions and their items
- `90206a5` — feat(mcp): add the tools to create months and manage contacts and adjustments
- `22f0e4f` — fix(api): reject text the database cannot store inside nested fields
- `c7ab09e` — fix(mcp): mark the tools that edit as destructive
- `647d7aa` — docs(mcp): document the write tools and how to disconnect an app
