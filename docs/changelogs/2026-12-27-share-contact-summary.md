# Compartir el resumen de un contacto

**Released:** 2026-12-27

## Summary

El resumen de un contacto se puede compartir como imagen desde su cabecera. La imagen se dibuja en un canvas del navegador con los colores y las fuentes del tema activo, sin dependencias nuevas ni cambios en la API. Está escrita para quien la recibe, no para quien lleva las cuentas. La primera versión compartía texto y se reemplazó en esta misma entrega.

## Highlights

- Imagen con el mismo estilo de la pantalla: dos columnas, o una sola si la otra está vacía.
- Se abre el menú de compartir del sistema o, si el navegador no puede compartir archivos, se descarga la imagen.

## Added

- Botón "Compartir" en el resumen, también para un contacto desactivado.
- `summaryPicture`, que decide qué se muestra, y `drawSummaryPicture`, que lo dibuja. Los subtotales y el total son los que envía la API.
- Títulos en segunda persona: "Gastos que compartimos" y "Lo que me pagas a mí".

La imagen omite los grupos vacíos, también los ajustes, y los nombres de las secciones, que solo le sirven al dueño.

## Files of interest

- `apps/web/src/app/features/contact-summary/summary-picture.ts`
- `apps/web/src/app/features/contact-summary/draw-summary-picture.ts`
- `apps/web/src/app/features/contact-summary/share-picture.ts`
- `apps/web/src/app/features/contact-summary/contact-summary-page/contact-summary-page.ts`

## Commits

- `0bf2980` — feat(web): write the summary of a contact as plain text for them
- `ac75544` — feat(web): share a text or copy it to the clipboard
- `1dcf1bc` — feat(web): share the summary of a contact from its header
- `6df1a3c` — feat(web): share the summary of a contact as an image instead of text
