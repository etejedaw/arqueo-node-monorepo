# Orden de arranque en desarrollo

**Released:** 2026-12-28

## Summary

`npm run dev` arrancaba la API y el frontend a la vez, y el frontend quedaba listo primero. Lo que se pedía a `/api` en ese intervalo fallaba en el proxy con `ECONNREFUSED`. Ahora el frontend arranca cuando la API ya acepta conexiones.

## Fixed

- `npm run dev` espera a la API con `scripts/wait-for-api.mjs`, que toma su dirección de `apps/web/proxy.conf.json`. `npm run dev:web` sigue arrancando solo.

## Files of interest

- `scripts/wait-for-api.mjs`
- `package.json`

## Commits

- `f4537cb` — fix(repo): start the frontend in dev only when the api accepts connections
