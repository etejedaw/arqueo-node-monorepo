---
name: release-changelog-public
description: Write the user-facing release entries of Arqueo in apps/landing/src/content/releases/ (shown on the landing's /changelog and published as /changelog.json), derived from the technical changelogs in docs/changelogs/. Trigger when the user asks to "publicar el changelog", "actualizar el changelog público", "escribir la entrada de la landing" or "novedades", or right after release-changelog generated technical entries that include changes a user notices. Never rewrites published entries.
---

# Release Changelog Public

Genera las entradas del **changelog público** de Arqueo: el que se lee en `https://arqueo.web.etejeda.dev/changelog/`. Formato en [`release-template.md`](./release-template.md).

Es la segunda mitad de un par. `release-changelog` lee los commits y escribe el changelog técnico en `docs/changelogs/`. Esta skill **no lee commits ni agrupa trabajo**: parte de esos changelogs y decide qué nota un usuario y cómo contárselo. Si falta el changelog técnico de lo que se quiere publicar, corre primero `release-changelog`.

## Contexto

- **El schema manda.** Los campos viven en `apps/landing/src/content.config.ts` y el build falla si no se cumplen. No se inventan campos.
- **Quién lo lee:** personas que usan Arqueo en su propio servidor o en el de alguien cercano, y quienes evalúan instalarlo. No leen el código.
- **Cada quien actualiza cuando quiere.** Por eso las entradas se agrupan por versión: una entrada con `version` cierra esa versión y se lleva todas las anteriores que no tengan una. Lo que se publica sin versión aparece como "En camino".
- **Las entradas son públicas y el repo también**: no mencionan herramientas ni documentos internos de planificación, ni datos reales de nadie.

## Flujo

### 1. Encontrar los changelogs técnicos pendientes

- Busca la fecha de la última entrada pública en `apps/landing/src/content/releases/` (el prefijo del nombre).
- Lista los changelogs de `docs/changelogs/` con un `Released` igual o posterior.
- La fecha es solo una heurística, porque las entradas no enlazan a su changelog técnico. Si uno de la misma fecha podría estar ya cubierto, abre las entradas de ese día y, si sigue la duda, pregunta.
- Si no queda ninguno pendiente, avisa y termina.

### 2. Decidir qué nota el usuario

**Lleva entrada** una función nueva, un cambio de uso, una mejora visible de rendimiento o un error que alguien sufría.

**No lleva** refactors, tooling, dependencias, CI, deploy, documentación, cambios internos de la API ni cambios de la propia landing. Ante la duda, pregunta.

### 3. Agrupar en entradas

- Normalmente un changelog técnico visible da una entrada.
- Los arreglos pequeños van juntos en una entrada con `tag: Arreglos`.
- Varios changelogs técnicos que cuentan la misma historia van en una sola entrada.
- **Toda versión mayor o menor (`X.Y.0`) lleva su entrada de lanzamiento**, con `tag: Lanzamiento`, `icon: rocket_launch`, `version: X.Y.0`, la versión en el título ("Arqueo 1.1: …") y el `order` más alto del día. Resume lo visible desde la versión anterior. Si la app no cambió, lo dice.
- **Un parche (`X.Y.Z` con `Z > 0`) no lleva entrada de lanzamiento** y el schema rechaza su `version`.

### 4. Proponer y confirmar

Muestra qué changelogs técnicos quedan sin entrada y por qué, y cuántas entradas salen, con su archivo y lo que cubre cada una. **Espera confirmación.**

### 5. Redactar

Una entrada por grupo, solo con frontmatter, en `apps/landing/src/content/releases/YYYY-MM-DD-NN-<slug>.md`:

- `YYYY-MM-DD`: el `Released` del changelog técnico, o el más reciente si cubre varios.
- `NN`: correlativo del día, con dos dígitos.
- `<slug>`: en inglés, corto y en kebab-case (`connect-an-assistant`).

| Campo        | Regla                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------ |
| `date`       | `YYYY-MM-DD`                                                                                                       |
| `order`      | Desempata las del mismo día: la más alta se muestra primero                                                        |
| `version`    | Solo en la entrada de lanzamiento, `X.Y.0`                                                                         |
| `tag`        | Una palabra. Reutiliza una existente: `Libro`, `Contactos`, `Meses`, `Diseño`, `Celular`, `MCP`, `Arreglos`         |
| `title`      | Una línea con lo que gana el usuario, no el nombre técnico                                                         |
| `icon`       | Nombre de [Material Icons](https://fonts.google.com/icons?icon.set=Material+Icons) en snake_case, no de Symbols     |
| `pitch`      | Una o dos frases: qué se puede hacer ahora y por qué sirve                                                         |
| `highlights` | De 2 a 5 frases, cada una con un cambio concreto                                                                   |

**Tono:** todo en español, de tú, sin endpoints, módulos, tablas ni librerías. Usa el vocabulario de la app: "asiento", "entrada", "salida", "libro".

### 6. Revisar con el usuario

`title`, `pitch` y `highlights` se muestran y se ajustan antes de darlos por listos.

### 7. Verificar

- `npm run build:landing` pasa.
- No se modificó ninguna entrada publicada.

**No hace commit.** Deja los archivos en el working tree.

## Reglas

- **Nunca tocar una entrada publicada.** Si algo cambia después, va en una entrada nueva.
- **No adelantar una versión:** `version` se escribe cuando la raíz del repo ya tiene ese número en `package.json`.
- **No copiar el `Summary` técnico:** está escrito para quien lee el código.
