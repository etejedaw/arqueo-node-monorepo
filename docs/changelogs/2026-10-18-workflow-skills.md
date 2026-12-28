# Skills compartidas de flujo de trabajo

**Released:** 2026-10-18

## Summary

Las skills de commits, changelog, migraciones y documentación de endpoints se escribieron primero dentro del repo, con reglas propias de Arqueo. Se reemplazan por las de `etejedaw/workflow-skills`, que sirven para cualquier proyecto. Lo específico de Arqueo pasa a `CLAUDE.md`, que manda sobre los valores por defecto de cada skill.

## Highlights

- Cuatro skills instaladas: `git-commit`, `release-changelog`, `typeorm-migration` y `bruno-endpoints`.
- `skills-lock.json` registra el origen y el hash de cada una.
- `CLAUDE.md` define cómo se crean las migraciones en este proyecto.

## Added

- Skills locales `commit`, `changelog`, `db-migration` y `bruno-doc`, la primera versión.
- Sección "Migraciones" en `CLAUDE.md`: confirmar antes de cambiar el esquema, DataSource, comandos, estilo y no correr `migration:run`.

## Changed

- `commit` pasa a `git-commit`, `changelog` a `release-changelog`, `db-migration` a `typeorm-migration` y `bruno-doc` a `bruno-endpoints`.
- Prettier ignora `.claude/skills` y `skills-lock.json`, para no modificar archivos que se instalan.

## Removed

- Las cuatro skills locales.
- La tabla de skills de `CLAUDE.md`, que repetía la descripción de cada una.

## Fixed

- La guía de migraciones pedía crear la extensión `pgcrypto`. `gen_random_uuid()` es nativa desde PostgreSQL 13 y no la necesita.

## Files of interest

- `CLAUDE.md`
- `skills-lock.json`
- `.claude/skills/`
- `.prettierignore`

## Commits

- `b135821` — chore: add claude skills for commit, changelog, db-migration and bruno-doc
- `f60f324` — docs(skills): clarify gen random uuid needs no pgcrypto extension
- `f879a8f` — chore(skills): replace local skills with workflow-skills
- `7f416a8` — docs(claude): document skills and migration settings
- `a5a6c5c` — chore(prettier): ignore installed skills
- `906c1b0` — docs(claude): drop the skills table that repeats the skill descriptions
