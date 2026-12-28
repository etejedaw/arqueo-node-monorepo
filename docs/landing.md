# Landing

Las decisiones de `apps/landing` que no se ven en el código, con su razón. Es la página del proyecto de código abierto, no la de una instancia: una instancia no tiene a quién hablarle, porque no hay registro.

- **Se publica aparte de la imagen de la app**, para que cada instalación no cargue con la página promocional.
- **Está solo en español y sin analítica ni telemetría.** La página promete que nadie sigue a quien usa Arqueo, y eso la incluye.
- **La demo del hero tiene que verse como la app.** Es una copia hecha a mano en `render-ledger.ts`, no la app: si cambia el diseño del mes o del resumen de un contacto en `apps/web`, cambia también aquí. Lo mismo vale para el correo de `ContactEmail.astro`.
- **La demo no muestra controles que no hacen nada**, porque se presenta como algo que se puede tocar.
- **Las capturas usan siempre datos inventados.** El repositorio y la página son públicos, y una base de desarrollo puede tener finanzas reales. Se sacan de la app con las respuestas de la API simuladas.
- **La versión que se muestra es la del `package.json` de la raíz**, así que subirla es parte de publicar una versión.
- **Una versión es la entrada de `content/releases/` que lleva `version`**, y agrupa las anteriores que no tienen una. Solo hay versiones `X.Y.0`: un parche no se anuncia.
- **La API lee estas mismas entradas para la página "Novedades" de la app**, así que un cambio en su formato se hace en los dos lados.
- **No lleva scripts inline**, porque la CSP de `public/_headers` los bloquea. Por eso `assetsInlineLimit` es 0.
- **Tocar solo la landing no redespliega la app**, ni al revés, salvo por los archivos de la raíz que comparten: cada workflow filtra por rutas.
- **`cookie` se declara aunque el código no lo importe:** sin él, el build de Astro toma la versión de otra app y falla.
