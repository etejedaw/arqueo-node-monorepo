# Constantes de cada módulo en su archivo

**Released:** 2026-12-27

## Summary

Las constantes de un módulo pasan a vivir en su `<módulo>.constants.ts` en vez de quedar sueltas al inicio del service, controller, filtro o helper que las usa, para que los valores que gobiernan el comportamiento de un módulo estén juntos en un solo lugar. La excepción es `common/`, donde cada pieza es chica y autocontenida y sus constantes se quedan junto al código.

## Changed

- Regla nueva en la sección "Código" de `docs/architecture.md`.
- Las constantes que quedaban sueltas en `auth` (`auth.errors.ts`, `utils/refresh-token-cookie.ts`) pasan a `auth.constants.ts`, y las de `sessions` (`sessions.service.ts`, `expired-sessions-cleanup.service.ts`) a `sessions.constants.ts`.

## Migration

- Una constante nueva de un módulo se declara en su `<módulo>.constants.ts`, creándolo si no existe. En `common/` no aplica.

## Files of interest

- `docs/architecture.md`
- `apps/api/src/auth/auth.constants.ts`
- `apps/api/src/auth/sessions/sessions.constants.ts`

## Commits

- `144d54f` — refactor(auth): move the remaining auth and sessions constants to their constants files
- `3f8fc13` — docs(architecture): keep module constants in their constants file except in common
