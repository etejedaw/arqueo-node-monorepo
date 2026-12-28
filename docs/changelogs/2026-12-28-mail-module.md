# Módulo de correo

**Released:** 2026-12-28

## Summary

La API puede enviar correos por SMTP con el módulo `mail`, que usa `@nestjs/mail`, el paquete oficial de Nest. Al ser SMTP, cada instalación conecta el servidor que quiera. El módulo no lleva un submódulo por proveedor, porque la librería ya separa el envío de quién lo entrega. Los correos se envían desde los controllers y nunca desde un service, para que una tool de MCP no envíe uno sin querer.

## Highlights

- Sin servidor de correo configurado la API arranca igual, y solo falla lo que necesita enviar.
- En desarrollo no hay que configurar nada: apunta al Mailpit de `docker-compose.yml`.
- Una plantilla base en español con el estilo de la app.

## Added

- `MailService`, con `send` para un contenido ya armado y `sendBranded` para la plantilla base.
- Variables `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` y `MAIL_FROM`, validadas al arrancar.
- Errores `MAIL_DISABLED` (`503`) y `MAIL_SEND_ERROR` (`502`), con su mensaje en español en el frontend.
- `apps/api/src/common/email-theme/`: los colores y las fuentes que comparten los correos.
- En los e2e, un buzón en memoria (`testMailbox()`) que nunca envía un correo real.

## Changed

- `docs/architecture.md` prefiere las librerías que Nest tiene o recomienda, sin submódulo por proveedor, y pide enviar los correos desde el controller.

## Migration

- En producción, una instalación que quiera enviar correos define `SMTP_HOST` y `MAIL_FROM`. `SMTP_USER` y `SMTP_PASSWORD` van las dos o ninguna, y el puerto por defecto es `587`.

## Files of interest

- `apps/api/src/mail/mail.module.ts`
- `apps/api/src/mail/mail.service.ts`
- `apps/api/src/mail/utils/render-branded-email.ts`
- `apps/api/src/common/config/mail.config.ts`

## Commits

- `89940a7` — feat(mail): add the mail module to send branded emails over smtp
- `e0b0cf6` — feat(web): add spanish messages for the mail errors
- `3a184d8` — docs(architecture): prefer the libraries nest recommends and send emails from controllers
- `1361b96` — refactor(mail): accept rendered content with a reply-to and share the email theme
