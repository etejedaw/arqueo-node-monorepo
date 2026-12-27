# Rediseño editorial del libro contable

**Released:** 2026-12-27

## Summary

El frontend pasa del tema oscuro único a un estilo de libro contable moderno ("Libro abierto editorial"): papel cálido de fondo, páginas blancas, tinta casi negra y un azul tinta para el punteo, con radios amplios y sin ornamentos. Hay dos temas, `arqueo-dia` (por defecto) y `arqueo-noche`, que el usuario alterna desde la topbar. `ThemeService` es el único dueño del tema, y un script en el `<head>` aplica la preferencia guardada antes del primer pintado. La pantalla del mes se rearma como un libro de dos páginas enfrentadas, Entradas (Deber) y Salidas (Haber). El resto de las pantallas y todo `shared/ui` adoptan el mismo lenguaje visual, y la interfaz habla de "asientos", "entradas" y "salidas". Las reglas nuevas quedan en `docs/frontend.md`.

## Highlights

- Temas día y noche con selector en la topbar, preferencia recordada y sin destello al cargar en modo noche.
- El mes como libro abierto: cabecera con el saldo y píldoras de entradas, salidas y por pagar; dos páginas con sus secciones; totales en recuadro y saldo en bloque sólido. En celular, un control segmentado alterna las páginas.
- Navegación en píldoras en la topbar y en una barra inferior bajo `sm`.
- Vocabulario de libro contable en la interfaz: "asiento" en vez de "fila", "entrada" y "salida" en vez de "ingreso" y "egreso", "Entradas · Deber" y "Salidas · Haber".

## Added

- Temas `styles/themes/arqueo-dia.css` y `arqueo-noche.css`, cada uno con su `color-scheme`, sus colores y sus sombras.
- Tokens `tint`, `primary`, `primary-hover`, `on-primary`, `on-brand`, `income-subtle`, `expense-subtle` y `warning-subtle`; radio `--radius-page` (24px); texto `--text-row` (15px); sombra `--shadow-raised`; variables `--control-edge` (borde de controles a 3:1) y `--bottom-nav-height`.
- Fuente Inter Tight variable, autoalojada en `public/fonts/` con su licencia OFL, para `font-display`.
- `ThemeService` (`core/services/theme.ts`), que guarda la preferencia en `localStorage["arqueo-theme"]` y actualiza `data-theme` y `theme-color`, y script inline en `index.html` que aplica el tema antes del primer pintado.
- Variantes `outline` y `primary` y tamaño `xl` en `UiIconButton`.
- Componente `ledger-page` (`features/months`), una página del libro con su cabecera, sus secciones, su estado vacío y su pie de totales.
- Barra de navegación inferior en `layout` para pantallas bajo `sm`.

## Changed

- `shared/ui` con el estilo editorial:
    - Botones y chips en píldora, y botón de ícono redondo por defecto.
    - Campos redondeados con borde `--control-edge`.
    - Check redondo del punteo con relleno `brand-solid`.
    - Diálogo y hoja inferior con `rounded-page` y sin halos.
    - Etiqueta `uiEyebrow` sin mayúsculas.
    - Toasts, alertas, estados vacíos, esqueletos y date picker adaptados.
- Topbar: marca, navegación en píldoras "Libro" y "Contactos" con `isActive()`, botón día/noche, píldora del usuario con su inicial y cerrar sesión.
- Pantalla del mes:
    - `month-hero` siempre visible con el `h1` del mes, el saldo y las acciones.
    - `month-strip` con flechas al periodo anterior y siguiente, junto a la tira de periodos.
    - `section-card` como sección de página.
    - `transaction-line` con los metadatos en texto atenuado y el check de "Pagado" solo en salidas.
    - Editores de asiento y de sección y esqueleto con el estilo nuevo.
- Login en tarjeta, contactos con avatar de inicial, resumen por contacto como cuenta del libro con subtotales al pie y el total destacado en la cabecera, contactos del mes y páginas de error con el mismo estilo.
- Textos de la interfaz y mensajes de `core/utils/error-messages.ts` con el vocabulario nuevo: "asiento", "entrada" y "salida", y "Agregar asiento en <sección>" al pie de cada sección.
- `--radius-card` pasa a 14px, `--text-caption` a 12px y `--text-compact` a 13px. Los radios y tamaños sueltos de las features se reemplazan por `rounded-page`, `rounded-card` y `text-row`.
- `docs/frontend.md` reescribe "Temas y tokens", "Tipografía", "Shell" y "Patrones de composición", y suma "El libro del mes" y el vocabulario de libro contable.

## Removed

- Tema `arqueo-dark.css`.
- Fuente Space Grotesk.
- Tokens `sidebar`, `brand-glow`, `text-micro`, `text-tiny` y `shadow-tone-icon`, y los alias de `:root` (`--bg-surface`, `--text-primary`, `--accent` y similares).
- Componentes `flow-bar` y `progress-ring` de `features/months`, que quedaron sin uso.

## Migration

- La regla "un solo tema oscuro" de `docs/frontend.md` se reemplaza por los temas día y noche. Las clases siguen usando tokens; las que nombraban tokens borrados se reemplazaron.
- El texto sobre `primary` o `brand-solid` usa su token `on-*`, nunca `text-white`.
- La preferencia de tema es lo único que la app guarda en `localStorage`. Un valor desconocido, como el antiguo `arqueo-dark`, cae en día.

## Files of interest

- `apps/web/src/styles.css`
- `apps/web/src/styles/themes/arqueo-dia.css`
- `apps/web/src/styles/themes/arqueo-noche.css`
- `apps/web/src/styles/ui.css`
- `apps/web/src/index.html`
- `apps/web/src/app/core/services/theme.ts`
- `apps/web/src/app/layout/layout.html`
- `apps/web/src/app/features/months/month-page/month-page.html`
- `apps/web/src/app/features/months/components/ledger-page/ledger-page.ts`
- `apps/web/src/app/features/months/components/month-hero/month-hero.ts`
- `docs/frontend.md`

## Commits

- `22e1a50` — feat(web): self-host the inter tight variable font
- `cc5614f` — feat(web): add the editorial day and night themes with inter tight for display
- `90c5e00` — feat(web): add outline and primary variants and an xl size to the icon button
- `2d7579e` — feat(web): restyle the shared ui kit in the editorial style
- `58ef533` — feat(web): add the day and night theme service and apply it before first paint
- `d888bf8` — feat(web): restyle the topbar with pill navigation, theme toggle and user pill
- `fc62e93` — feat(web): say asiento instead of fila in the error messages
- `0e0aba5` — style(web): restyle the login page as an editorial card
- `f9a151a` — style(web): restyle the error pages as an editorial page
- `f148089` — style(web): restyle the contacts page and call rows entries
- `bfbe6a3` — style(web): lay out the contact summary as a ledger account
- `02d6e29` — feat(web): restyle month editors and call rows asientos
- `8fa529f` — feat(web): redesign month header with balance pills and month arrows
- `bff91f7` — feat(web): lay out the month as a two-page ledger
- `ec8eb79` — refactor(web): remove unused flow bar and progress ring
- `6b81b60` — refactor(web): add a row text token, enlarge the small text tokens and drop unused ones
- `7fca7a3` — refactor(web): use the radius and row text tokens instead of arbitrary values
- `092d57d` — docs(frontend): document the editorial ledger redesign and the day and night themes
- `f0556e4` — feat(web): say entrada and salida instead of ingreso and egreso and add asiento to the section button
- `e7f4ecf` — feat(web): move the main navigation to a bottom bar on mobile
- `3773e21` — docs(frontend): document the mobile bottom bar and the entrada and salida wording
