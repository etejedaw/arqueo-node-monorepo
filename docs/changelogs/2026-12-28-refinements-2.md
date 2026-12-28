# Ajustes menores: body de OAuth, enlaces al proyecto y seed

**Released:** 2026-12-28

## Summary

Tres cambios chicos e independientes: `oidc-provider` lee el body de sus rutas sin que Nest lo parsee antes, la app y el correo del resumen enlazan a la página del proyecto, y el seed de desarrollo deja de marcar entradas como pagadas.

## Added

- Pie de página en la web, con enlaces a la página del proyecto y a su autor.
- Enlace a la página del proyecto en el correo del resumen de un contacto.
- `express` como dependencia directa de `apps/api`, que ahora lo importa en runtime.

## Changed

- La app se crea con `bodyParser: false` y `configureApp` parsea JSON en todo menos `/api/oauth/*`. Un body mal formado o demasiado grande en esas rutas lo responde `oidc-provider`, con su formato y su límite de 56 KB.

## Fixed

- El aviso "already parsed request body detected" de `oidc-provider`.
- El seed de desarrollo marcaba entradas como pagadas, y solo se paga una salida.

## Files of interest

- `apps/api/src/app.setup.ts`
- `apps/web/src/app/layout/site-footer/site-footer.ts`
- `apps/api/src/contact-summaries/utils/render-summary-email.ts`
- `apps/api/scripts/seed-dev.ts`

## Commits

- `8ff1e29` — fix(api): mark only expenses as paid in the dev seed
- `f21cd56` — feat(contact-summaries): link to the project page in the summary email
- `3dc5199` — feat(web): add a footer with links to the project page and its author
- `926ed42` — fix(api): leave the body of the oauth provider routes unparsed
- `f8a7098` — test(oauth): check that the provider receives the body unread
- `5a43e76` — docs(repo): add the rule of the unparsed oauth body
- `9292b46` — build(api): declare express as a direct dependency
