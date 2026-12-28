# Cabecera del mes y páginas del libro

**Released:** 2026-12-27

## Summary

La cabecera del mes se rediseña en torno al saldo, que es la cifra que se busca al abrirlo, y las secciones se crean desde el título de su página. Como la página ya dice si es de entradas o de salidas, el formulario deja de preguntar el tipo. El saldo que cierra el libro va en amarillo sobre negro en los dos temas, con tokens propios para no confundirlo con lo que falta pagar.

## Highlights

- El saldo del mes en grande, con entradas, salidas y por pagar al lado.
- Un botón "Sección" en el título de cada página.
- Los montos negativos se escriben "−$15.000".

## Added

- `MonthSteps`, los controles para pasar al mes anterior y al siguiente.
- Tokens `balance-surface`, `balance-label` y `balance-figure` en los dos temas.

## Changed

- `MonthHero` recibe el mes, los meses existentes y el resumen, y enlaza al resumen por contacto.
- El tipo de una sección nueva lo da la página desde la que se crea.
- El texto de una página sin secciones es más corto.
- `docs/frontend.md` documenta dónde se crean secciones y asientos, el uso de los tokens del saldo y el formato de los negativos.

## Fixed

- `formatMoney()` pone el signo menos antes del símbolo de la moneda.
- Los botones pequeños miden 44px de alto en pantallas táctiles.

## Files of interest

- `apps/web/src/app/features/months/components/month-hero/month-hero.ts`
- `apps/web/src/app/features/months/components/month-steps/month-steps.ts`
- `apps/web/src/app/features/months/components/ledger-page/ledger-page.ts`
- `apps/web/src/app/shared/utils/money.ts`
- `apps/web/src/styles/themes/arqueo-dia.css`
- `apps/web/src/styles/themes/arqueo-noche.css`

## Commits

- `0ef9abf` — feat(web): shorten the hint of an empty ledger page
- `539bb7a` — fix(web): make small buttons 44px tall on touch screens
- `320d7b0` — fix(web): put the minus sign before the currency in negative amounts
- `e609835` — feat(web): add sections from the title of each page and show the closing balance in yellow
- `4579e4a` — feat(web): take the type of a new section from the page it is created in
- `bc1d967` — feat(web): redesign the month header around the balance
- `260654f` — docs(frontend): add where sections and entries are created, the balance colors and the negative amounts
