# Actualización de las skills

**Released:** 2026-12-26

## Summary

Las skills instaladas se sincronizan con su origen y se suma `ui-ux-pro-max`, una guía de diseño de interfaces con datos que se consultan por búsqueda. Al sincronizar se descarta un ajuste local de `typeorm-migration` sobre las rutas de un monorepo; las de este proyecto están en `CLAUDE.md`.

## Highlights

- `bruno-endpoints` pide actualizar también los tests de endpoints cuando cambia uno.
- Nueva skill `ui-ux-pro-max` para diseñar y revisar interfaces.
- `skills-lock.json` registra el commit de origen de cada skill.

## Added

- Skill `ui-ux-pro-max`, con sus catálogos, scripts de búsqueda y tests.

## Changed

- `bruno-endpoints` revisa los tests de endpoints del recurso, si el proyecto los tiene, y pide correrlos antes de cerrar.
- `typeorm-migration` recibe un ajuste local con las rutas del monorepo, que la sincronización revierte después al texto de su origen.
- `skills-lock.json` pasa a la versión 2 de su formato.

## Files of interest

- `skills-lock.json`
- `.claude/skills/bruno-endpoints/SKILL.md`
- `.claude/skills/typeorm-migration/SKILL.md`
- `.claude/skills/ui-ux-pro-max/SKILL.md`

## Commits

- `6ef2ef6` — docs(skills): point typeorm-migration at monorepo app paths
- `8590094` — chore(skills): sync workflow-skills with upstream
- `e09a2cf` — chore(skills): add ui-ux-pro-max skill and migrate the lock to v2
