# Instrucciones del proyecto para Claude Code

**Released:** 2026-08-19

## Summary

El repo define cómo trabaja Claude Code en él. `CLAUDE.md` parte apuntando a la herramienta de planificación como única fuente de verdad y termina apuntando a `docs/`: las reglas de lo construido viven junto al código, y fuera del repo queda solo lo que falta construir. Un servidor MCP configurado en el repo da acceso a esa planificación.

## Highlights

- Cada dato tiene un solo dueño: si está en un documento se enlaza, y si se lee en el código no se escribe.
- Las reglas de código y de negocio se consultan en `docs/architecture.md` y `docs/business-rules.md`.
- Las credenciales del servidor MCP se leen de un archivo local, fuera de `.mcp.json`.

## Added

- `CLAUDE.md` con la descripción del proyecto y su fuente de verdad.
- `.mcp.json` con el servidor MCP de la herramienta de planificación, con los grupos de funciones que no se usan desactivados.
- `.env.claude.example` con las variables que necesita el servidor.

## Changed

- La fuente de verdad de lo construido pasa a `docs/`. Una regla que cambia se actualiza en su archivo, con su razón.
- El servidor MCP se autentica con email y contraseña en vez de un token de API.
- `.mcp.json` carga `.env.claude` desde `CLAUDE_PROJECT_DIR`, sin depender de la carpeta desde la que se inicia.

## Migration

- En `.env.claude`, reemplazar el token por el email y la contraseña, con los nombres de `.env.claude.example`.

## Files of interest

- `CLAUDE.md`
- `.mcp.json`
- `.env.claude.example`

## Commits

- `479d7a2` — chore: add affine mcp config
- `f7e8a9b` — chore(mcp): resolve env file from project dir
- `e0a5c44` — chore(claude): replace affine api token with email and password vars
- `8cc8831` — docs(claude): add project instructions with affine source of truth
- `343656b` — docs(claude): point the source of truth to docs and keep affine for the roadmap
