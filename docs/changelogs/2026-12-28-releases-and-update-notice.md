# Novedades y aviso de versión nueva

**Released:** 2026-12-28

## Summary

La app muestra lo que trae la versión instalada y le avisa a quien administra cuando sale una nueva. Las novedades son las mismas entradas que publica la landing, copiadas en la imagen: así cada instancia muestra las suyas sin pedirle nada a otro servidor. La versión nueva se busca en el último release de GitHub, que existe solo cuando una versión se publicó, y la consulta no envía ningún dato de la instancia.

## Highlights

- Página "Novedades" en `/releases`, a la que se entra desde "Mi cuenta", con las entradas agrupadas por versión.
- Aviso para quien administra cuando cambia X o Y en X.Y.Z. Un parche o una función sin versión no avisan.
- Quien cierra el aviso no lo vuelve a ver en ese navegador hasta la versión siguiente.

## Added

- `GET /releases`, con las novedades hasta la versión instalada.
- `GET /releases/update`, con la versión instalada y la disponible. Pide el permiso `updates:read`, que solo tiene un administrador.
- `UpdatesService`, que consulta a GitHub al arrancar y cada 24 horas. Si la consulta falla, conserva lo último que supo y deja un `warn` en el log.
- Variables `RELEASES_PATH` y `UPDATE_CHECK`.
- Dependencia `yaml` en la API, para leer las entradas.

## Changed

- La imagen copia `apps/landing/src/content/releases`.

## Migration

- No hay que configurar nada. `UPDATE_CHECK=false` apaga la consulta y el aviso; en desarrollo ya vienen apagados.
- Las versiones 1.0 y 1.1 no tienen el aviso, así que no se enteran de la siguiente.

## Files of interest

- `apps/api/src/releases/updates.service.ts`
- `apps/api/src/releases/releases.service.ts`
- `apps/api/src/common/config/releases.config.ts`
- `apps/web/src/app/layout/release-notice/release-notice.ts`
- `apps/web/src/app/features/releases/releases-page/releases-page.html`

## Commits

- `52e357b` — feat(releases): serve the installed releases and check github for a newer version
- `60866fc` — build(docker): ship the release entries in the image
- `7a95836` — feat(web): add the releases page
- `00ffb8e` — feat(web): tell admins when a new version is available
- `6b2a56f` — docs(releases): document the versions, the update check and its settings
