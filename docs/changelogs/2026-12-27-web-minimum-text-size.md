# Texto mínimo de 12px en la web

**Released:** 2026-12-27

## Summary

La clase `text-xs` medía 10,5px, porque la raíz de la web mide 14px y Tailwind la define en rem. Eso quedaba bajo el mínimo de 12px que fija `docs/frontend.md`. El tamaño se corrige en el tema y no en cada uso, para que toda la app lo cumpla desde un solo lugar.

## Fixed

- `--text-xs` vale 12px en el tema, lo que cubre las ayudas de los formularios, las etiquetas y los avatares que ya usaban la clase.

## Files of interest

- `apps/web/src/styles.css`

## Commits

- `f8b6e08` — fix(web): raise the smallest text to 12px
