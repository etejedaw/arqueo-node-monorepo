# Montos ocultos

**Released:** 2026-12-28

## Summary

Los montos parten ocultos en cada carga de la app y se muestran con un botón de la barra superior, porque alguien puede estar mirando la pantalla. El ocultamiento vive en los pipes `money` y `signedMoney`, así que todo monto se tapa por defecto y mostrarlo siempre es una decisión explícita.

## Highlights

- Un ojo en la barra superior muestra u oculta los montos de todas las pantallas.
- Un monto oculto se ve como `$ •••••`, sin dejar ver su largo ni su signo.
- La elección no se recuerda: al recargar o cerrar la sesión se ocultan de nuevo.

## Added

- `AmountsService`, con el estado, y el token `AMOUNTS_START_HIDDEN`, con el valor inicial.
- `injectPrivateMoney()`, para los textos que se arman en el código y no en la plantilla.
- Pipe `alwaysVisibleMoney`, para los formularios de edición, donde hay que ver lo que se corrige.
- `src/test-providers.ts`, que hace partir los tests con los montos a la vista.

## Changed

- `money` y `signedMoney` dejan de ser puros, porque su resultado depende también de si los montos están ocultos.
- `rowFacts()` recibe cómo formatear los montos, e `incomeRestLabel()`, el monto ya formateado.
- La imagen y el correo del resumen de un contacto siguen llevando los montos reales.
- `docs/frontend.md` suma la regla.

## Files of interest

- `apps/web/src/app/core/services/amounts.ts`
- `apps/web/src/app/shared/utils/private-money.ts`
- `apps/web/src/app/shared/utils/money-pipe.ts`
- `apps/web/src/app/layout/layout.html`

## Commits

- `8529a36` — feat(web): hide the amounts until they are shown from the top bar
- `b21917e` — docs(repo): add the rule of the hidden amounts
