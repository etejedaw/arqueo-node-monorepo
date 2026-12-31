# Architecture

Las reglas para escribir el código del backend y las decisiones de arquitectura que lo definen, con su razón. Son estables: marcan los límites de lo que se escribe y no describen cómo funciona cada pieza, que se lee en el código. Las reglas del negocio están en [`business-rules.md`](business-rules.md) y los endpoints, en `docs/api/`.

El backend vive en `apps/api`: las rutas `src/` y `test/` de este documento son relativas a esa carpeta.

## Módulos por dominio

El código se organiza por módulo de dominio, no por capa técnica:

```
apps/api/src/
├── <módulo>/            # un módulo por dominio
│   └── <submódulo>/     # parte del dominio que este módulo usa y nadie más
├── common/              # piezas transversales: config, decoradores, errores, filtros, pipes y módulos de apoyo que usan varios módulos
└── database/            # data source del CLI, naming strategy y migraciones
```

Cada módulo de negocio nuevo sigue la misma forma.

Reglas:

- **Cada módulo de negocio es autocontenido: se puede copiar a otro proyecto y adaptarlo fácilmente.** Por eso no importa `src/database/` ni archivos internos de otro módulo: depende del framework, de `src/common/` y, si necesita otro módulo, lo declara en los `imports` de su `@Module` y usa solo lo que ese módulo exporta (`admin` importa `UsersModule`). La excepción son `@Auth`, `@CurrentUser` y el tipo `AuthUser`: solo marcan o leen el request, así que cualquier módulo los usa sin que cuente como depender de `auth`. La otra es `mcp`, que importa los DTOs, las respuestas y los tipos de los módulos cuyos services usa: es un adaptador de entrada, como los controllers, y duplicarlos haría que las validaciones y los campos que salen dejaran de coincidir. Por eso `JwtModule` es global: el guard funciona en cualquier módulo sin importar `AuthModule`.
- **Por lo mismo, las dependencias entre módulos van en un solo sentido:** si dos módulos se importan entre sí, no se puede copiar uno sin el otro. `sections` importa de `periods`, nunca al revés; `users` es la base y no depende de ningún módulo. Los DTOs de un módulo viven en el módulo dueño del recurso.
- **Una operación que necesita varios módulos vive en otro módulo que los importa a todos.** Crear un mes también copia sus secciones, así que necesita `periods` y `sections`. Si viviera en `periods`, los dos módulos se importarían entre sí; por eso vive en `months`, que importa ambos.
- **Un módulo que necesita reaccionar a cambios de otro del que depende no invierte la dependencia.** No hay eventos ni `forwardRef`: un evento dejaría la reacción fuera de la transacción del cambio. Lo que depende de un servicio externo y necesita reintentos (un correo, un webhook) va a una tarea aparte.
- **Un módulo exporta solo lo que otro módulo inyecta.**
- **Dónde vive un módulo lo decide el sentido de su dependencia, no de qué trata.** Si el padre lo necesita y nadie más lo usa, es un submódulo (`src/<módulo>/<submódulo>/`): el padre no lo re-exporta, y el submódulo puede usar las entidades, tipos y decoradores del padre, pero no su módulo ni sus services. Si es él quien depende del padre, o si otro módulo también lo necesita, es un módulo propio en `src/`.
- **Un endpoint anidado bajo el recurso de otro módulo vive en el módulo dueño de los datos.** `GET /periods/:year/:month/sections` está en `sections`, no en `periods`: así la ruta no obliga a invertir la dependencia entre módulos.
- **Los pipes, interceptores y filtros globales se registran en un módulo** (`APP_PIPE`, `APP_INTERCEPTOR`, `APP_FILTER`), no con `new` en `main.ts`, para que Nest les inyecte sus dependencias.

## Capas dentro de un módulo

```
controller   → adapta HTTP: lee params, query y body ya validados, llama al service y arma la respuesta
service      → reglas de negocio; no conoce HTTP ni el formato de la respuesta
entities/    → TypeORM; sin lógica de negocio
dto/         → entrada, validada con class-validator
decorators/  → decoradores propios del módulo; los que sirven a varios módulos van en common/decorators/
responses/   → salida
interfaces/  → interfaces con nombre
types/       → alias de tipo
*.errors.ts  → errores de dominio del módulo y su mapeo a status HTTP
helpers/     → funciones puras con reglas de negocio del módulo, sin Nest ni base de datos; se testean en test/
utils/       → funciones puras sin reglas de negocio que solo usa el módulo; las que sirven a varios módulos van en common/
```

- **Un controller puede inyectar el service de un módulo que el suyo importa** para resolver el recurso padre (el período del usuario) y pasarle su id al service propio; la regla de negocio queda en los services.
- **Los correos los envía el controller, después de que el service termina, y nunca un service.** Una tool de MCP usa los mismos services, así que un correo enviado desde uno saldría sin que nadie lo pidiera. Cada punto de entrada decide si lo envía; una tarea programada también lo es. Los avisos de una sección sí nacen de un service, pero solo quedan anotados en `section_notices`, dentro de la transacción del cambio: el correo lo envía la tarea.
- **La huella de un resumen enviado (`fingerprintSummary`) sale solo de los datos que ve el contacto, nunca del correo ya armado.** Cambiar cómo se calcula haría que todos los resúmenes ya enviados digan que cambiaron y que el mismo resumen se guarde otra vez con otro número de versión.
- **La versión y el registro de un envío se guardan juntos después de enviarlo, con el resumen que se envió.** Volver a leerlo guardaría algo distinto de lo que recibió el contacto si alguien lo cambió entretanto.
- **El contenido de una versión (`SummaryContent`) se copia campo por campo.** Un dato nuevo en el resumen no llega solo al historial: hay que sumarlo ahí, y nunca uno que el contacto no ve.
- **El service puede recibir el DTO de entrada** (`create(userId, periodId, createSectionDto)`).

## Avisos de una sección

- **Todo método que escriba asientos o ítems corre dentro de `TransactionsService.trackNotices`.** Compara la sección antes y después, así que una escritura que quede fuera cambia lo que ve el contacto sin avisarle. Marcar como pagada una sección y reordenar sus filas van fuera, porque [no avisan](business-rules.md#las-cuentas-con-un-contacto).
- **Un aviso guarda cómo estaba la sección antes del primer cambio, no la lista de cambios.** El correo sale de comparar eso con lo que hay al enviarlo, y por eso lo que se deshace antes de enviar no se cuenta.
- **La espera es de 1 minuto fuera de producción**, para probar los avisos sin esperar los 5 de la regla.
- **El correo se envía sin mantener bloqueado el aviso**, para que un servidor de correo lento no frene a quien anota. Quien lo toma suma un intento y un cambio nuevo lo vuelve a 0: si al terminar no coincide, el aviso no se borra y parte de lo que ya se envió.

## API HTTP

- **`/auth` es para conseguir o recuperar credenciales, sin sesión, y `/users/me` para operar sobre la cuenta propia, con sesión.**

## Frontend servido por la API

En producción hay una sola imagen: la API sirve también el build del frontend, en el mismo origen. Así el frontend llama a `/api/v1` sin CORS, y la cookie del refresh token, que es `SameSite=Strict`, viaja sin configurar dominios. En desarrollo el frontend corre con su propio servidor y su proxy, y la API no sirve nada fuera de `/api`.

- **Una ruta fuera de `/api` que no es un archivo devuelve `index.html`**, para que el router del frontend la resuelva al recargar. Una ruta de `/api` que no existe responde el `404` JSON, nunca el HTML.
- **`/.well-known` también es de la API**, porque los estándares de OAuth fijan esas rutas en la raíz del dominio. Es lo único suyo fuera de `/api`.
- **Los archivos estáticos no pasan por Nest**: no llevan throttling, versionado ni pipes.
- **Solo se guardan en caché sin revalidar los archivos con hash de contenido en el nombre.** Un `index.html` o un archivo del service worker guardado dejaría a la gente en una versión vieja de la app.
- **La CSP es la que trae helmet por defecto y no se abre para el frontend:** lo que bloquea se resuelve [en el frontend](frontend.md#producción-y-pwa).
- **El `Dockerfile` es lo único que va a producción; `apps/api/docker-compose.yml` es solo para desarrollo y pruebas.** La base no va en la imagen: cada instalación conecta su propio Postgres con las variables `DB_*`.

## Integraciones externas

- **Si Nest tiene o recomienda una librería para algo, se usa esa, y no lleva submódulo por proveedor.** La librería ya separa lo que se hace de quién lo hace, así que el submódulo solo repetiría esa separación. El módulo que se nombra por lo que hace la usa directo: `mail/` usa `@nestjs/mail`, y cambiar de proveedor es cambiar su transporte.
- **Un servicio externo sin una librería así se envuelve en dos niveles: un módulo que se nombra por lo que hace y, dentro, un submódulo por proveedor.** Los demás módulos usan solo el de afuera: cambiar o sumar un proveedor no los toca. Un paquete que no es un servicio externo se envuelve en un solo módulo que se nombra por lo que hace (`common/hashing/`); lo nativo de Node y del framework no se envuelve.
- **El submódulo de un servicio externo devuelve los tipos del módulo padre** (APIs HTTP, SDKs de terceros): el formato del servicio externo no sale del submódulo.
- **Sin interfaz común antes de tiempo.** Con un solo proveedor, el service del padre llama directo al del submódulo. Si dos proveedores llegan a implementar lo mismo, la interfaz común se decide entonces.
- **Si el servicio externo falla, el submódulo lanza un error propio** y el service del padre decide qué hacer.

## Novedades y versiones

- **Las novedades son las mismas entradas que publica la landing** (`apps/landing/src/content/releases/`), y la imagen lleva una copia. Así cada instancia muestra las suyas sin pedirle nada a otro servidor.
- **La versión instalada es la de la entrada más reciente con `version`**, no la de un `package.json`: es la misma que cierra el grupo de novedades, así que las dos no pueden contradecirse.
- **La versión nueva se busca en el último release de GitHub y no en la landing**, porque existe solo cuando la versión se publicó.

## Errores

Toda respuesta de error tiene la forma `{ statusCode, code, message, details? }`, con `code` estable para que el frontend decida qué hacer y `message` en inglés listo para mostrar. El mensaje va en inglés porque el código, los commits y los `code` también lo están: la API habla un solo idioma.

- **El service lanza una subclase de `DomainError`** (`src/common/errors/domain.error.ts`) con su `code` y su mensaje. No sabe de status HTTP.
- **Cada módulo mapea sus errores en `<módulo>.errors.ts`** con `createErrorsFilter([[ErrorClass, HttpStatus]])` y lo registra como `APP_FILTER` en su módulo. La coincidencia es por `instanceof`, así que una subclase hereda el status de su padre.
- **Cada respuesta `4xx` de la API deja una línea `warn` en el log**, para poder diagnosticar en producción un `401` o un `409` que saca a alguien de la sesión.
- **Una regla sobre un campo que el DTO no puede revisar solo**, como un `debtor` en una fila que no es cuota, la revisa el service y su error trae `VALIDATION_FAILED` y `details`, igual que cualquier error de validación.
- **Un campo que el DTO rechaza o no declara responde `422`**, con `details: [{ field, messages }]` y un solo mensaje por campo, de los que están en `src/common/validation/`. Lo que falla antes del DTO, como un JSON mal formado o un parámetro de ruta inválido, responde `400`.
- **Los decoradores de validación de un campo se evalúan de abajo hacia arriba**, así que el chequeo más básico va al final, justo sobre `@IsOptional()`: `@MaxLength()`, `@IsString()`, `@IsNotEmpty()`. Así un campo que falta responde `Is required` y no `Must be text`.
- **Unicidad sin interpretar errores de Postgres:** el service consulta antes de escribir si el valor está libre, y el insert usa `orIgnore()`; si no inserta, lanza el error de dominio. Así una carrera entre dos requests responde un `409` y no un `500`, sin que el service dependa de códigos ni nombres de constraints.

## Validación y serialización

- **Entrada:** el pipe de validación global valida body, query y params contra el DTO del handler y los convierte a sus tipos. Los parámetros de ruta solo los convierten los pipes explícitos del handler (`ParseIntPipe`, `ParseUUIDPipe`), así `0x9` o `9e0` se rechazan en vez de convertirse en un número.
- **Salida:** solo sale lo que la clase de respuesta marca con `@Expose()`, y cada handler que devuelve una entidad declara esa clase con `@Serialize(ItemResponse)`. Si lo olvida, la entidad sale vacía (`{}`) en vez de filtrar campos como `password`. La entidad y el service devuelven la fila completa, sin `@Exclude()` ni `select: false`: qué se publica se decide en la capa de transporte.
- **Una clase de respuesta se nombra por lo que contiene, no por el endpoint:** `GET /:id` y `PATCH /:id` comparten `UserResponse`. Cada módulo tiene las suyas aunque se repitan con las de otro, para no depender de sus internos.

## Autenticación y permisos

- **Un endpoint protegido lleva `@Auth()` en su método, y lo que no lo lleva es público.** No hay guard global ni `@Public()`, y `@Auth` no se pone en la clase ni se mezcla con uno en la clase.
- **El login valida el body con su DTO, no con un `LocalStrategy` de Passport**, que lo leería en un guard, antes de la validación y de la normalización del email.
- **Un email inexistente tarda lo mismo que uno real:** el login compara la contraseña contra un hash falso, porque responder antes revelaría qué emails tienen cuenta.
- **El bloqueo por intentos fallidos cuenta por email e IP, exista o no la cuenta**, para no revelar qué emails la tienen. Un tope más alto por email frena un ataque repartido entre muchas IP, y un login correcto no lo reinicia.
- **El login reserva su intento antes de verificar la clave**, para que una ráfaga de logins simultáneos no pruebe más claves que las permitidas.
- **El rechazo por bloqueo responde `429`, igual que el límite de requests**, y no el `401` de las credenciales: el usuario tiene que saber que la salida es esperar.
- **El usuario se carga desde la base en cada request**, para que desactivarlo, borrarlo o cambiarle el rol rija de inmediato aunque su token no haya vencido.
- **La sesión es un access token corto y un refresh token largo.** El access token viaja en el header `Authorization` y el refresh token solo en una cookie `HttpOnly` y `SameSite=Strict`, así el JavaScript del frontend nunca lo lee.
- **El refresh token se guarda hasheado, con un hash rápido** y no con el de las contraseñas: es un valor aleatorio largo, así que no se revierte por fuerza bruta, y se puede buscar directo.
- **Cada refresh rota el token.** El usado se marca y se conserva hasta que vence, porque sin su fila no se detectaría el reuso; una tarea programada diaria borra solo los vencidos.
- **Una sesión es una fila de `sessions`, con sus refresh tokens colgando de ella, y el access token lleva su id (`sid`).** El guard comprueba en cada request que siga abierta: así cerrar un dispositivo le quita el acceso de inmediato y no cuando vence su access token. Por eso `SessionsModule` es global, igual que `JwtModule`.
- **La sesión tiene un vencimiento absoluto desde el login**, que la rotación hereda y no extiende. Sin él, un token robado se podría rotar para siempre.
- **La rotación bloquea en el orden usuario → sesión → token**, el mismo del borrado en cascada. Sin ese bloqueo, una rotación simultánea puede dejar viva una sesión que se estaba cerrando.
- **Reusar un refresh token ya rotado cierra todas las sesiones del usuario**, porque indica que alguien más tiene una copia. La excepción es una ventana de gracia corta: ahí se toma como otra pestaña del mismo navegador y responde `409`, para que reintente con la cookie nueva.
- **Una sesión autenticada antes del último cambio de contraseña se rechaza por su fecha**, para [cerrar las sesiones](business-rules.md#la-instancia-y-sus-cuentas) en un reseteo sin que `users` dependa de `auth`: `users` guarda `passwordChangedAt`, y el guard y el refresh lo comparan con `authenticatedAt`. El cambio propio pone los dos en la misma transacción con el reloj de la base, así quedan iguales y esa sesión sobrevive.
- **Los enlaces para elegir una contraseña son un módulo propio, `password-links`, que `users` importa.** Los anula `UsersService` en la misma transacción que cambia la contraseña o el email o desactiva la cuenta, así ningún camino nuevo se olvida de hacerlo.
- **Un enlace se guarda, se usa y se anula con el usuario bloqueado, y se vuelve a leer después del bloqueo**, para que dos requests simultáneos no lo usen dos veces.
- **El token de un enlace viaja en el fragmento de la URL**, que el navegador no envía, para que no quede en logs ni en el header `Referer`. En la base queda solo su hash.
- **Pedir un enlace busca la cuenta y envía el correo después de responder**, para que el tiempo no delate si existe. Por eso un fallo de envío queda solo en el log.
- **El reseteo del administrador envía el correo antes de cambiar nada**, así un fallo de envío deja todo como estaba. Si entretanto cambió el email de la cuenta responde `409`: el enlace quedó en una dirección que ya no es suya, y no se guarda.
- **El cambio de la contraseña propia y `/users/me/sessions` viven en `auth`**, porque tocan las sesiones y `users` no depende de `auth`.
- **El refresh valida al usuario igual que el guard.** Desactivar a alguien no borra sus refresh tokens, así que al reactivarlo vuelven las sesiones que no hayan vencido.

### Registro de seguridad

- **Un evento se escribe con `SecurityLogService.record` dentro de la transacción de la acción**, así no queda una acción sin registro ni un registro de algo que no pasó. Un rechazo se registra en una transacción que sí se confirma y el error se lanza después, para que un rollback no se lo lleve.
- **El registro va siempre al final del [orden de bloqueo](#base-de-datos)**, y bloquea a las personas que nombra con `FOR KEY SHARE`: si una se está borrando, espera y guarda el evento sin sus datos.
- **Toda acción del administrador sobre una cuenta bloquea primero a los admins activos.** Sin eso, dos que actúan uno sobre el otro se esperan entre sí.
- **Un login fallido hace las mismas consultas exista o no la cuenta**, para que el registro no la delate por el tiempo.
- **`security_events` guarda ids y no nombres**, para que borrar a una persona no deje copias. Una columna nueva con datos de ella se suma a `erasePerson`.
- **Se pagina con el id del último registro y no con un offset**, porque los eventos nuevos entran por arriba y correrían las páginas.

### Roles y permisos

Los roles y los permisos de cada uno se definen en `src/auth/auth.permissions.ts`.

- **Cada endpoint declara el permiso que pide** con `@Auth("recurso:acción")`; `@Auth()` sin permisos exige solo sesión. Si el rol no tiene todos los permisos pedidos, responde `403`.
- **Un rol con `recurso:manage` tiene todas las acciones de ese recurso**, como en CASL, para que pasar a CASL sea cambiar solo el guard.

## MCP y OAuth

`src/mcp` ofrece las finanzas a un asistente como Claude en `/api/mcp`, y `src/oauth` le entrega los tokens con `oidc-provider`. Qué puede hacer un asistente está en [`business-rules.md`](business-rules.md#las-apps-conectadas).

- **Las tools llaman a los services, no a los endpoints**, y cada una declara su `@Serialize`: sin él la respuesta sale vacía, igual que en un controller.
- **Una clase de tools lleva `@UseFilters(McpErrorsFilter)`.** Los filtros globales escriben una respuesta HTTP, que en una llamada MCP no existe.
- **Una tool que edita o borra lleva `DESTRUCTIVE_TOOL`, y una que solo agrega, `WRITE_TOOL`**, que es lo que la especificación entiende por destructivo: el cliente puede pedir confirmación según eso.
- **El schema de una tool describe la entrada y el DTO la valida**, para que las reglas vivan en un solo lugar y el error diga qué campo falla.
- **Una tool que agrega ítems responde un resumen y no el asiento con su detalle.** El asistente ya tiene lo que mandó, y repetírselo en cada llamada llena su contexto.
- **Un guard, pipe, interceptor o filtro global también corre en las llamadas MCP**, donde `switchToHttp()` no devuelve el request. El que lo lea revisa antes `context.getType()`.
- **Un token de OAuth solo sirve en `/api/mcp`, y uno de la sesión no sirve ahí.** Por eso los de OAuth son opacos y no un JWT firmado con el secreto de la sesión.
- **`PUBLIC_URL` es el origen con que los tokens quedan atados a esta instancia**, y las URLs que publica OAuth salen de ella y no de los headers del request, que un cliente puede inventar. Cambiarla desconecta las apps.
- **Los clientes se identifican con la URL de su documento (CIMD)**, sin registro previo: un registro abierto dejaría que cualquiera llenara la base. En `oidc-provider` esto es experimental y puede cambiar en una versión menor, por eso va fijado con `~`.
- **`/api/oauth/*` recibe el body sin parsear**: la app se crea con `bodyParser: false` y `configureApp` parsea JSON solo en las demás rutas, porque `oidc-provider` lee el body por su cuenta y avisa si otro ya lo leyó.
- **La cookie de sesión de `oidc-provider` se descarta en cada request**, para que siempre se pida permiso y una cuenta no herede la conexión que otra dejó en el mismo navegador.
- **Las claves de `oidc-provider` se generan al arrancar**: solo firman cookies de una autorización en curso y tokens de identidad, que no se usan. Un reinicio corta las autorizaciones a medias, no las conexiones.
- **`oauth_records` guarda el hash de cada código y token**, nunca su valor, y una tarea diaria borra los vencidos.
- **Guardar un token bloquea su permiso, y desconectar una app también, siempre en el orden usuario → permiso.** `oidc-provider` gasta el refresh token y guarda el nuevo por separado: sin el bloqueo, desconectar en medio deja un token vivo.

## Límite de requests

Los límites viven en `src/common/throttling/throttling.constants.ts`, uno por throttler con nombre.

- **El límite global cuenta todas las rutas de una IP en un solo contador**, para que repartir los requests entre rutas no lo multiplique.
- **El refresh cuenta por el dueño del refresh token**, y por IP si no hay uno: un token robado usado desde muchas IP suma en la misma cuenta, y varias personas detrás de una IP no se quitan intentos.
- **Los envíos de correo tienen un límite propio por usuario**, para que una cuenta robada no gaste la cuota del proveedor ni dañe la reputación del dominio.
- **Pedir y usar un enlace de contraseña comparten un throttler por IP**, con un contador por ruta. La espera entre pedidos de una misma cuenta va aparte, en `password_links`, porque un `429` por cuenta diría que existe.
- **Un throttler que cuenta por usuario corre después de `@Auth`**, porque antes no hay `request.user`. Por eso `@UseGuards(RouteThrottlerGuard)` va encima de `@Auth()`: el guard de más arriba corre al final.
- **Hay dos guards porque Nest aplica cada throttler en todas las rutas donde corre el guard:** `GlobalThrottlerGuard` aplica solo `default` y `RouteThrottlerGuard`, los demás. Una ruta con límite propio salta con `@SkipThrottle` los de las otras rutas.
- **Los contadores de requests y los intentos de login fallidos viven en memoria**, porque la API corre en una sola instancia: un reinicio los vacía.

### IP del cliente

- **`TRUST_PROXY` tiene que ser el número exacto de proxies que hay delante de la API** (`0` sin proxy, `1` con CapRover): con uno de más, un cliente puede inventar su IP con un header.
- **La IP del par es `X-Real-IP` si la API confía en un proxy, o la de la conexión si no.** El nginx de CapRover pisa el `X-Real-IP` que mande el cliente.
- **`CF-Connecting-IP` se usa solo si el par está en un rango de Cloudflare**, porque cualquiera que le pegue directo al servidor puede mandarlo. Los rangos están en `src/common/throttling/cloudflare-ip-ranges.constants.ts` y se actualizan a mano cuando Cloudflare los cambia.
- **Una IPv6 cuenta por su red `/64`**, porque un cliente recibe la red completa y podría rotar direcciones para escapar del límite.

## Base de datos

- **El esquema cambia solo con migraciones.** `synchronize` está apagado.
- **Las migraciones corren al arrancar la API**, para que la imagen funcione sin pasos manuales. Cada una se registra en el arreglo de `src/database/migrations/index.ts`: las que no están ahí no corren.
- **Toda migración se escribe pensando en una base que ya tiene datos.** Al actualizar la imagen corre sola sobre los datos reales, sin que nadie la revise: si falla, la API no arranca, y si borra algo, se pierde. Por eso una columna obligatoria, un `UNIQUE`, un `CHECK` o un cambio de tipo primero rellena o corrige las filas existentes, y borrar datos se avisa antes de escribirla.
- **Una migración generada se revisa a mano antes de commitearla:** un renombre de columna sale como `DROP` + `ADD` y pierde los datos.
- **PK UUID** generadas por la base.
- **Fechas `timestamptz` siempre.** Toda entidad tiene `CreateDateColumn` y `UpdateDateColumn`, más `DeleteDateColumn` si usa softdelete, todas con `type: "timestamptz"`; sin él, Postgres guarda la hora sin zona y se corre.
- **Montos en `bigint`**, nunca `numeric` ni `float`. El driver los lee como `number`, porque ningún monto se acerca a `Number.MAX_SAFE_INTEGER`.
- **Softdelete donde un recurso se desactiva.** Desactivar llena `deleted_at` y las consultas de TypeORM lo excluyen solas; `withDeleted` es explícito en el código (`scope=all`). El borrado físico es un endpoint aparte. Un recurso sin softdelete es una decisión explícita, no un olvido.
- **De los datos financieros, solo `periods`, `transaction_series` y `contacts` tienen una FK al usuario** ([por qué](business-rules.md#los-meses)). Lo demás valida su dueño a través de su padre y se borra en cascada con él. La excepción es la fila que referencia su serie con `ON DELETE SET NULL`, porque es de su mes y no de la serie. El cliente nunca manda el id de una serie; el de un contacto sí, así que asignarlo valida el dueño.
- **Las FK hacia `contacts` son `NO ACTION` y `DEFERRABLE INITIALLY DEFERRED`.** Impiden borrar un contacto con historial, y van diferidas porque si no Postgres las revisa antes de que termine la cascada y borrar un usuario falla. Las excepciones son `section_notices`, `email_log` y `summary_versions`, que se borran en cascada: un aviso pendiente, el registro de un correo o una versión guardada no son historial de las cuentas y no deben impedir borrar a su contacto. Un pago (`summary_payments`) sí lo es; su FK a la versión también va diferida, porque borrar el mes borra las dos.
- **Compartir un contacto no guarda a qué cuenta**, solo la marca `sharedByEmail`: la cuenta se busca por email en cada consulta. Así la respuesta no revela si existe y sirve igual para una que se cree después.
- **Lo ajeno responde como lo que no existe.** Un recurso de otro usuario pedido por id responde el mismo `404` que uno inexistente: un `403` confirmaría que el id existe.
- **Relaciones con `Relation<>`.** Toda propiedad de relación dentro de un módulo se tipa como `Relation<Entidad>` (`transaction: Relation<Transaction>`). La metadata de los decoradores usaría la clase relacionada mientras el archivo se carga, y dos entidades que se importan entre sí harían fallar el arranque.
- **Una relación hacia la entidad de otro módulo se declara con su nombre como texto** (`@ManyToOne("Section")`) y la propiedad se tipa `unknown`, sin importar la clase. TypeORM conoce la FK y `migration:generate` la genera. Una columna plana con la FK escrita a mano en la migración no sirve: TypeORM propone borrar en cada `migration:generate` las FK que no ve en las entidades.
- **Las entidades no declaran `name` en sus columnas:** `SnakeNamingStrategy` las pasa a snake_case.
- **Los nombres de constraints e índices los genera `SnakeNamingStrategy`, y una migración escrita a mano usa los mismos:** `pk_<tabla>`, `uq_<tabla>_<columnas>`, `fk_<tabla>_<columnas>` e `idx_<tabla>_<columnas>`. Uno de más de 63 caracteres, el límite de Postgres, lleva un nombre explícito.
- **Leer y luego escribir filas compartidas va en una transacción con `SELECT ... FOR UPDATE`**, por ejemplo para que dos requests simultáneos no dejen la instancia sin administrador.
- **Las filas se bloquean siempre en el orden usuario → serie → mes → sección → fila → ítem → aviso → enlace de contraseña → evento de seguridad, y las de una misma tabla, ordenadas por `id`.** En otro orden, dos operaciones cruzadas, o una y un borrado en cascada, se esperan entre sí hasta que Postgres aborta una. Si se revisa un conjunto para cambiar una fila de la misma tabla, el conjunto se bloquea primero.
- **La serie que hay que bloquear se lee primero sin bloqueo y se vuelve a leer con él.** Si entretanto la fila cambió de serie, la transacción se repite desde el principio, para no bloquear fuera de orden. La serie de una cuota y la de su deudor se bloquean juntas.
- **Una operación que toca varios meses los bloquea a todos con `FOR SHARE`, y también las secciones donde crea o mueve filas**, para que borrar uno espere a que termine.
- **Todo lo que escribe en un mes comprueba dentro de su transacción que esté abierto, con `PeriodsService.assertOpen` o uno de los `findOpenFor…`**, que lo bloquean. Leer `closedAt` antes, sin bloqueo, dejaría escribir en un mes que se está cerrando. La excepción es el historial de un resumen (envíos, versiones y pagos), que [se escribe también con el mes cerrado](business-rules.md#las-cuentas-con-un-contacto).
- **Crear filas en una serie existente la bloquea con `FOR UPDATE` antes de leer sus filas o listar los meses, y crear una serie bloquea al usuario con `FOR UPDATE`.** Sin eso, dos requests simultáneos dejan un mes con dos filas de la serie, o sin ninguna.
- **Asignar un contacto bloquea al usuario con `FOR KEY SHARE` y después al contacto con `FOR SHARE`**, para no asignar uno que se está desactivando.
- **Escribir en el historial de un resumen bloquea al usuario con `FOR KEY SHARE`, al contacto con `FOR NO KEY UPDATE` y al mes con `FOR SHARE`, en ese orden** (`ContactsService.lockForHistory` y `PeriodsService.findOneForShare`). El bloqueo del contacto es lo que evita que dos requests simultáneos repitan un número de versión o un pago: `SummaryVersionsService` y `SummaryPaymentsService` suponen que quien los llama ya lo tiene.

## Configuración

- **Un archivo por tema** en `src/common/config/`, cada uno con `registerAs` y una clase de class-validator que lo valida al arrancar.
- **Se inyecta con `ConfigType<typeof xConfig>`** y su `KEY`, o con `xConfig.asProvider()` en los módulos que la consumen (TypeORM, JWT y el que sirve el frontend).

## Código

- **La solución más simple que resuelve la tarea.** Sin abstracciones prematuras (tres líneas parecidas son mejor que una abstracción equivocada), sin funcionalidades ni refactors fuera del alcance, y sin capas de compatibilidad cuando se puede cambiar el código directamente.
- **Sin validación defensiva** para casos que el código anterior ya garantiza. Se valida en los bordes: la entrada del usuario (DTOs) y las respuestas de servicios externos.
- **Lo que no se usa se borra.**
- **Los paquetes se agregan, quitan y actualizan con su CLI** (`npm install`, `npm uninstall`), y los scripts con `npm pkg set`. Nunca se edita `package.json` ni `package-lock.json` a mano.
- **Lo que trae Nest antes que código propio, y lo nativo antes que un paquete.** Si Nest, Node o la plataforma ya resuelven algo, se usa eso en vez de escribirlo o sumar una dependencia: `@SerializeOptions` detrás de `@Serialize`, `app.enableCors()` en vez del paquete `cors`, `fetch` en vez de `axios`.
- **Las piezas de Nest se crean siempre con su CLI** (`nest g`), nunca a mano. Un módulo nuevo parte con `nest g resource <nombre>`, y lo que se suma después a un módulo existente (controller, service, guard, pipe…) se genera con su schematic (`nest g controller`, `nest g service`…) para que quede registrado en el módulo.
- **Las guías oficiales de Nest y de Angular, y la documentación de las demás librerías, se consultan en su versión actual, no de memoria**, porque cambian entre versiones. Si Context7 está instalado, se consultan con él; si no, en su documentación oficial.
- **Sin comentarios.** El contexto de una decisión va al commit o a `docs/`. Solo se aceptan directivas que interpreta una herramienta y una línea sobre una regex no trivial.
- **`import type` solo para interfaces y tipos**, nunca para una clase que Nest inyecta o valida (un service del constructor, un DTO de `@Body()` o `@Query()`): se borra al compilar y rompe la inyección o la validación.
- **Imports relativos, sin alias `@`.** `tsc` no reescribe los `paths` en el JS que emite, así que `node dist/main` fallaría con `Cannot find module`; resolverlo pediría `tsconfig-paths` en runtime y un mapeo en Jest y en el CLI de TypeORM.
- **Una firma nombra sus tipos compuestos:** no escribe `User & Pick<AuthUser, "role">`, sino una interfaz que diga qué representa (`TransactionWithShare`), o un alias si solo recorta otro tipo (`RoleHolder`).
- **Interfaces, alias de tipo y constantes van en su propio archivo**, nunca dentro del service, controller, DTO o filtro que los usa: en un módulo, en `interfaces/`, `types/` (`.type.ts`) y `<módulo>.constants.ts`. En `common/`, los tipos van junto a la pieza que los usa y las constantes se quedan dentro de ella. Si un tipo sale de una lista de valores, la lista va en el archivo del tipo (`SHARE_TYPES` y `ShareType`).

## Tests

- **Tests solo en `test/`**, nunca dentro de `src/`. Cada test replica en `test/` la ruta del archivo que prueba (`src/users/users.service.ts` se prueba en `test/users/users.service.spec.ts`), y un archivo de test prueba un solo archivo. Hay dos tipos y cada uno corre con su propia config.
- **Tests unitarios** (`.spec.ts`): deterministas, con ids y fechas fijos, y con las dependencias simuladas en `Test.createTestingModule`. No tocan la base.
- **Tests e2e de endpoints** (`.e2e-spec.ts`) en `test/<módulo>/`, uno por recurso. Levantan la app completa con `configureApp()`, la misma configuración que usa `main.ts`, y hacen requests HTTP contra la base de test. Cada endpoint tiene un `describe("METHOD /api/v1/ruta")` que prueba su contrato completo: el caso válido y lo que guarda, las validaciones con sus bordes, los permisos, los recursos inexistentes o ajenos, los conflictos y la respuesta.
- **Los e2e prueban también al usuario impredecible:** requests simultáneos, acciones repetidas, recursos que otro acaba de borrar, datos con tipos o textos inesperados y sesiones que cambiaron mientras trabajaba.
- **Cada test e2e arma sus propios datos**, porque las tablas se vacían antes de cada uno. Los archivos corren uno a la vez porque comparten la base, que es distinta de la de desarrollo. Lo que usan varios archivos va a `test/helpers/`, y lo que usa uno solo queda al final de su spec.
- **Cuando dos requests simultáneos compiten**, el test acepta cada resultado válido de la carrera y comprueba lo que no puede romperse, sin asumir cuál gana.
- **No hay tests intermitentes.** Un test que falla en una corrida y pasa en otra es un bug, del código o del test: se busca su causa (estado compartido entre tests, dos registros con el mismo `createdAt`, un orden sin desempate) y se corrige, no se da por bueno porque pasa al repetirlo.
- **Un test que revela un bug** afirma el comportamiento correcto y se marca con `it.failing`. Al corregir el bug, el test pasa a `it`: si sigue como `it.failing`, la suite falla y avisa que ya se corrigió.
