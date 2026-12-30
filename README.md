# Arqueo

App de finanzas personales que reemplaza una planilla Excel de control mensual: ingresos, egresos por categoría, cuotas `(n/total)`, gastos compartidos, envío de correos y resumen del mes.

## Stack

- NestJS 11 + TypeORM + PostgreSQL
- Angular 22 (zoneless, signals) + Tailwind CSS 4 + ng-primitives
- Rutas versionadas bajo `/api/v1`
- Landing en Astro + Tailwind CSS 4, publicada en Cloudflare Workers

## Estructura

Monorepo con npm workspaces. Cada app vive en `apps/` y tiene su propio `package.json`; el lockfile, el lint, prettier y husky son únicos y están en la raíz.

```
apps/
├── api/      # @arqueo/api: NestJS + TypeORM
├── landing/  # @arqueo/landing: Astro
└── web/      # @arqueo/web: Angular
docs/         # arquitectura, reglas de negocio y colección Bruno
```

## Desarrollo local

Requisitos: Node (versión en `.nvmrc`) y Docker.

```bash
nvm use
npm install
npm run db
cp apps/api/.env.example apps/api/.env
npm run dev
```

`npm run dev` levanta la API, el frontend y la landing (`http://localhost:4321`) juntos; el frontend queda en `http://localhost:4200` y manda `/api` a la API en `http://localhost:3000` por el proxy de `ng serve`. El frontend espera a que la API acepte conexiones, para que el proxy no reciba peticiones que todavía no puede entregar. Para levantar solo una, `npm run dev:api`, `npm run dev:web` o `npm run dev:landing`.

El `.env` local va en `apps/api/.env`, porque los scripts de la API corren con esa carpeta como directorio de trabajo. El `.env.test.local` de los e2e va en `apps/api/.env.test.local`.

Si una variable no está definida, se usa su valor por defecto de desarrollo, que coincide con `apps/api/docker-compose.yml`. Una variable definida pero vacía (`DB_HOST=`) no toma el valor por
defecto y hace fallar la validación al arrancar.

### Datos de prueba

`npm run seed:dev` llena la base local con datos ficticios para probar la app a mano. Corre contra la base de `apps/api/.env` y se niega si `NODE_ENV` no es `dev`, si `DB_HOST` no es un host local o si hay migraciones pendientes (se aplican arrancando la API una vez). Es idempotente: si los usuarios del seed ya existen, no toca nada; para volver a sembrar, borra `seed-user@arqueo.local` desde la administración y córrelo de nuevo.

- **Usuarios**, ambos con la contraseña `DevLibro-2026`: `seed-admin@arqueo.local` (administrador, sin finanzas) y `seed-user@arqueo.local` (usuario con todas las finanzas de prueba).
- **Contactos**: Camila, Diego y Andrés, este último desactivado.
- **Meses**: los dos anteriores al actual, el actual y el siguiente, creados en orden para que cada uno copie las secciones y arrastre las series del anterior. Los pasados quedan pagados, el actual a medias y el siguiente sin pagar.
- **Secciones y filas**: sueldo, otros ingresos, hogar compartido al 50 % con Camila, tarjeta, cuotas (una con Diego de deudor y otra que termina), suscripciones que no suman al total y gastos personales con filas que debe un contacto, un reparto con Diego y un monto negativo. Los meses pasados y el actual tienen un supermercado con ítems de detalle, y hay un ajuste para Camila y otro para Diego.

## Scripts

Se corren desde la raíz.

| Script                                 | Qué hace                                                                          |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| `npm run dev`                          | Arranca la API, el frontend y la landing en modo watch                            |
| `npm run dev:api` / `npm run dev:web`  | Arranca solo la API o solo el frontend                                            |
| `npm run dev:landing`                  | Arranca solo la landing                                                           |
| `npm run build:api`                    | Compila la API a `apps/api/dist`                                                  |
| `npm run build:web`                    | Compila el frontend a `apps/web/dist/arqueo/browser`                              |
| `npm run build:landing`                | Compila la landing a `apps/landing/dist`                                          |
| `npm run db` / `npm run db:down`       | Levanta y baja PostgreSQL, pgAdmin y Mailpit                                      |
| `npm run test:api`                     | Tests unitarios de la API                                                         |
| `npm run test:e2e:api`                 | Tests e2e de la API contra la base de test                                        |
| `npm run test:web`                     | Tests del frontend (Vitest)                                                       |
| `npm run lint` / `npm run lint:fix`    | ESLint de todo el monorepo                                                        |
| `npm run format`                       | Prettier sobre el código de las tres apps                                         |
| `npm run typecheck`                    | Typecheck de la API (`tsc`), del frontend (`ngc`) y de la landing (`astro check`) |
| `npm run migration:generate -- <ruta>` | Genera una migración desde las entidades                                          |
| `npm run migration:create -- <ruta>`   | Crea una migración vacía                                                          |
| `npm run seed:dev`                     | Carga datos ficticios en la base local                                            |

El resto de los scripts de cada app (`start:debug`, `test:cov`, `typeorm`…) se corren con `npm run <script> -w apps/api` o `-w apps/web`.

## Migraciones

La API corre las migraciones pendientes al arrancar (`migrationsRun: true`), así que una imagen nueva actualiza el esquema sola. Las rutas van relativas a `apps/api`: `npm run migration:generate -- src/database/migrations/<Nombre>`. Cada migración generada:

1. Se revisa a mano antes de commitear: un renombre de columna sale como `DROP` + `ADD` y pierde datos.
2. Se agrega al arreglo de `apps/api/src/database/migrations/index.ts`. Si no está ahí, la API no la corre.

## Docker

```bash
docker build -t arqueo .
docker run -p 3000:3000 --env-file apps/api/.env arqueo
```

El contexto de build es la raíz del repositorio, no `apps/api`. La imagen necesita un PostgreSQL accesible con las variables `DB_*`.

## Landing

La página del proyecto se publica en Cloudflare Workers con cada push a `main` que toque `apps/landing`. El repositorio necesita los secrets `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`. Para probar en local los headers y el 404, `npm run preview:worker -w apps/landing` sirve el último build con el runtime de Workers.

## Correos

Arqueo envía correos por SMTP, así que sirve cualquier servidor. En producción, sin `SMTP_HOST` la app funciona igual, pero lo que necesita enviar un correo responde un error. Los enlaces para elegir una contraseña usan `PUBLIC_URL`, así que en producción hay que definirla.

- `SMTP_HOST` y `SMTP_PORT`: el servidor. En producción el puerto por defecto es `587`, que exige STARTTLS; con `465` la conexión va cifrada desde el inicio.
- `SMTP_USER` y `SMTP_PASSWORD`: van las dos o ninguna.
- `MAIL_FROM`: el remitente, como `Arqueo <arqueo@example.com>`. En producción es obligatorio si hay `SMTP_HOST`.

En desarrollo no hay que configurar nada: los valores por defecto apuntan al Mailpit que levanta `npm run db`, que recibe los correos sin entregarlos y los muestra en `http://localhost:8025`. `SMTP_PORT` es también el puerto en que se publica Mailpit.

## Novedades y versiones nuevas

La página "Novedades" muestra lo que trae la versión instalada. Una vez al día, la API pregunta a GitHub cuál es el último release de Arqueo y, si hay una versión nueva, se lo avisa a quien administra. La consulta no envía ningún dato de la instancia. En desarrollo está apagada.

- `UPDATE_CHECK`: con `false`, no consulta ni avisa.
- `RELEASES_PATH`: la carpeta con las novedades. La imagen ya la trae configurada.

## Conectar un asistente (MCP)

Arqueo trae un servidor MCP en `<PUBLIC_URL>/api/mcp`, para que un asistente como Claude consulte y anote tus finanzas. Se agrega como conector personalizado con esa URL; al conectarlo se abre Arqueo para iniciar sesión y dar el permiso.

`PUBLIC_URL` es la dirección con que se abre Arqueo, sin ruta ni `/` al final (`https://arqueo.example.com`), y en producción exige `https`. Sin ella la app funciona igual, pero no se puede conectar ningún asistente y los enlaces de los correos no abren. Conectarlo desde claude.ai exige que la instancia sea accesible desde internet; con Claude Code alcanza con `http://localhost:4200/api/mcp` en desarrollo.

## Licencia

[AGPL-3.0](LICENSE)
