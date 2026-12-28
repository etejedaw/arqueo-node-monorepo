# La parte de una sección es siempre un porcentaje

**Released:** 2026-12-27

## Summary

La parte por defecto de una sección deja de admitir un monto fijo. Ese monto se aplicaba a cada fila por separado, pero se leía como un total de la sección. El monto fijo sigue disponible en cada fila y en cada ítem, donde no es ambiguo.

## Highlights

- `shareValue` de una sección es un porcentaje de 0 a 100.
- El formulario pregunta si la sección es un gasto compartido y, si lo es, pide el porcentaje.

## Changed

- `CreateSectionDto` y `UpdateSectionDto` limitan `shareValue` a 100.
- La web deja de ofrecer un monto fijo en la sección.
- `docs/business-rules.md` y la documentación Bruno de las secciones reflejan la regla.

## Removed

- `shareType` de la entidad `Section`, de sus DTOs y de `SectionResponse`.
- `InvalidShareError` del módulo `sections`: el rango lo valida el DTO.

## Migration

- `RemoveShareTypeFromSections1798416984007` elimina `sections.share_type`. La API la aplica al arrancar.
- Antes de eliminarla, copia la parte fija de cada sección de egreso a sus filas sin parte propia y sin ítems, para que sus montos no cambien, y deja la sección en 100 %.
- El `down` vuelve a crear la columna como porcentaje, pero no recupera los montos fijos.
- Los clientes dejan de enviar `shareType` al crear o editar una sección: ahora se rechaza con `422`.

## Files of interest

- `apps/api/src/database/migrations/1798416984007-RemoveShareTypeFromSections.ts`
- `apps/api/src/sections/dto/create-section.dto.ts`
- `apps/api/src/sections/entities/section.entity.ts`
- `apps/api/src/transactions/helpers/my-share.helper.ts`
- `apps/web/src/app/features/months/components/section-editor/section-editor.html`

## Commits

- `ad99bcf` — feat(sections): make the share of a section always a percentage
- `2f18fb8` — feat(web): ask if a section is a shared expense and take its share only as a percentage
- `ac46a9c` — docs(business-rules): add that the share of a section is always a percentage
