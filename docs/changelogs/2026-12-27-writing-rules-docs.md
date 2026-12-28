# Documentación reducida a reglas estables

**Released:** 2026-12-27

## Summary

Los documentos de `docs/` pasan a contener solo reglas y decisiones que el código no puede explicar, cada una con su razón. Lo que describía cómo funciona cada pieza se quita, porque se lee en el código y se desactualizaba. La guía oficial de cada framework manda sobre lo propio, y los archivos de la web se renombran para seguirla.

## Highlights

- `docs/frontend.md` se reescribe como reglas de escritura sobre la guía de estilo de Angular.
- `docs/business-rules.md` explica para quién es Arqueo y separa las limitaciones temporales de las reglas.
- `docs/architecture.md` conserva solo los límites y sus razones.

## Added

- Regla de migraciones: toda migración se escribe pensando en una base que ya tiene datos.
- Regla de consultar la documentación oficial en su versión actual.
- `CLAUDE.md` pide leer el documento que corresponda antes de escribir código y avisar si la tarea contradice una regla.

## Changed

- Los guards, interceptors y pipes de la web se nombran con guion, como los genera la CLI de Angular: `auth-guard.ts`, `error-interceptor.ts`, `money-pipe.ts`. Su contenido no cambia.
- La cuenta de administrador se describe como la cuenta personal de quien administra, con sus propias finanzas.

## Removed

- Descripciones de pantallas y de piezas que se leen en el código, y reglas repetidas entre documentos.

## Files of interest

- `docs/architecture.md`
- `docs/frontend.md`
- `docs/business-rules.md`
- `CLAUDE.md`
- `apps/web/src/app/core/guards/auth-guard.ts`
- `apps/web/src/app/core/interceptors/error-interceptor.ts`

## Commits

- `64f4b3c` — docs(architecture): keep only the rules the code cannot explain
- `a41f399` — docs(business-rules): clarify the admin account and the current currency scope
- `81f07e8` — refactor(web): name guards, interceptors and pipes with hyphens as the angular cli does
- `1bd5839` — docs(architecture): keep only stable rules and consult the current official guides
- `f82d9c2` — docs(business-rules): explain who arqueo is for and set apart the temporary limitations
- `8d8543a` — docs(frontend): restructure as writing rules that follow the angular style guide
- `994974b` — docs(repo): require reading the docs before coding and warning about rule violations
- `b03f05f` — docs(architecture): require migrations to be safe for existing data and remove repeated rules
