# Ajustes menores

**Released:** 2026-12-28

## Summary

Tres cambios chicos e independientes: el texto de un asiento se puede copiar desde el mes, las dependencias quedan sin vulnerabilidades conocidas y ESLint deja de aplicar una regla en la API.

## Changed

- El texto de un asiento se puede seleccionar y copiar. Un clic sigue abriendo su detalle, salvo que se esté seleccionando.
- ESLint no aplica en la API la regla sobre asignar instancias de clases.

## Fixed

- Las vulnerabilidades que reportaba `npm audit`, con `overrides` para `glob` y `minimatch`.
- Los scripts de instalación de los paquetes que los traen quedan denegados en `allowScripts` de `package.json`.

## Files of interest

- `apps/web/src/app/features/months/components/transaction-line/transaction-line.ts`
- `package.json`
- `eslint.config.mjs`

## Commits

- `f60d7fd` — feat(web): let the text of an entry be selected and copied
- `e1d6bd9` — build(deps): fix npm audit vulnerabilities and deny unreviewed install scripts
- `a7d6dcb` — chore(lint): turn off the class instance assignment rule for the api
