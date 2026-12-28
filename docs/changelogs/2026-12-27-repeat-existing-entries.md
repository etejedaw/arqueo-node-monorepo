# Repetir asientos que ya existen

**Released:** 2026-12-27

## Summary

Un asiento anotado una sola vez puede empezar a repetirse cada mes o convertirse en una cuota sin borrarlo y crearlo de nuevo. Marcar una sección como recurrente sigue sin cambiar los asientos que ya tiene, porque pueden ser gastos de una sola vez: la web pregunta si también se repiten.

## Highlights

- El editor de un asiento sin serie ofrece repetirlo cada mes o anotarlo en cuotas.
- Al hacerlo, pregunta si se anota también en los meses siguientes ya creados.
- El editor de sección ofrece repetir también los asientos existentes.

## Added

- Opción "Repetir también los asientos que ya existen" en el editor de sección, visible cuando la sección repite lo nuevo y tiene asientos sin serie.
- Aviso propio si la sección se guardó pero faltan asientos por repetir, con la opción de reintentar.

## Changed

- La edición de un asiento sin serie envía `recurring` o `installment`, según lo elegido.
- La opción de la sección pasa a llamarse "Repetir lo que anote aquí" y explica su efecto.
- El número de cuota parte en 1.
- `docs/business-rules.md` aclara que marcar una sección como recurrente no cambia sus filas existentes.

## Files of interest

- `apps/web/src/app/features/months/components/row-editor/row-editor.ts`
- `apps/web/src/app/features/months/components/row-editor/row-form.ts`
- `apps/web/src/app/features/months/components/section-editor/section-editor.ts`

## Commits

- `1edc71c` — feat(web): clarify the option that repeats the new entries of a section
- `6dc6649` — feat(web): let an existing entry start repeating or become an installment
- `6e32f7b` — feat(web): offer to repeat the existing entries of a section that repeats the new ones
- `6a51836` — docs(business-rules): add that marking a section as recurring leaves its existing rows unchanged
