# Refinamientos

**Released:** 2026-12-29

## Summary

Cambios pequeños e independientes: el saldo del mes como porcentaje de las entradas, los campos de fecha en el celular, la demo de la landing al día con la app y el tag de versión en la imagen publicada.

## Added

- `MonthHero` muestra `balancePercentOfIncome` bajo el saldo del mes. No aparece si el mes no tiene entradas positivas.
- Workflow `tag-image.yml`: al subir un tag `vX.Y.Z`, espera la imagen de ese commit en GHCR y le agrega el tag `X.Y.Z`, sin reconstruirla. También se puede lanzar a mano con un tag existente.

## Changed

- `formatPercentOfIncome` escribe los negativos con el mismo signo menos que los montos.
- La demo de la landing muestra el porcentaje del saldo y ya no usa "Debe" y "Haber". La captura del mes en el celular se regeneró.

## Fixed

- Los campos de fecha se veían deshabilitados en el celular, aunque se podían usar.
- El spec de los pipes de montos dependía de que otro registrara el locale `es-CL`.
- Los tests e2e corrían sin la protección de `oidc-provider` contra direcciones internas, porque Jest aísla el `globalThis` donde Node guarda el despachador de `fetch`. `E2eEnvironment` se lo entrega, y un test comprueba el bloqueo. En la app siempre estuvo activa.

## Files of interest

- `.github/workflows/tag-image.yml`
- `apps/web/src/app/features/months/components/month-hero/month-hero.ts`
- `apps/web/src/styles/ui.css`
- `apps/api/test/e2e-environment.ts`
- `apps/landing/src/utils/render-ledger.ts`

## Commits

- `3ad8080` — ci(repo): tag the published image with the release version
- `e08ccb4` — test(web): register the locale in the money pipes spec
- `11b17b5` — feat(web): show the balance as a percentage of the income
- `aa0a53a` — feat(landing): show the balance percentage and drop the debit and credit labels
- `ad05e8b` — fix(web): stop showing the date fields as disabled on phones
- `83f6458` — test(oauth): protect the fetch of the e2e tests from internal addresses
