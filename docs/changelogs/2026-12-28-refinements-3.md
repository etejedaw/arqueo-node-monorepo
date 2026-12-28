# Refinamientos

**Released:** 2026-12-28

## Summary

La sección Novedades muestra cinco entradas y un botón para ver más, para que la página no crezca con cada versión. La API sigue entregando la lista completa y el corte se hace en el frontend.

## Changed

- `ReleasesPage` agrega cinco entradas cada vez que se pulsa "Mostrar más" y lleva el foco a la primera nueva. Cuenta entradas y no versiones, así que una versión puede quedar cortada hasta el siguiente grupo.

## Files of interest

- `apps/web/src/app/features/releases/releases-page/releases-page.ts`

## Commits

- `35ede7e` — feat(web): show the releases five at a time
