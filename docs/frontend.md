# Frontend

Las reglas para escribir el frontend Angular de `apps/web` y las decisiones que lo definen, con su razón. Son estables: marcan los límites de lo que se escribe y no describen cómo es cada pantalla ni cómo funciona cada pieza, que se lee en el código. La prioridad la tiene la [guía de estilo oficial de Angular](https://angular.dev/style-guide): aquí va lo que ella no define, y si una regla la contradice, gana la guía. Las reglas del negocio están en [`business-rules.md`](business-rules.md), las del backend en [`architecture.md`](architecture.md) y los endpoints, en `docs/api/`.

## Estructura y dependencias

```
apps/web/src/
├── app/
│   ├── core/         # lo que existe una sola vez: services, interceptors, guards y el contrato con la API (models/)
│   ├── shared/
│   │   ├── ui/       # design system: una carpeta por pieza
│   │   └── utils/    # funciones y pipes que usan varias features
│   ├── layout/       # lo que rodea a las pantallas con sesión
│   └── features/     # una carpeta por feature
│       └── <feature>/
│           ├── <feature>.ts      # service de la feature (HTTP)
│           ├── <feature>-page/   # una carpeta por página
│           └── components/       # componentes de la feature, uno por carpeta
└── styles/           # estilos del design system y un archivo por tema
```

- **Una feature se puede leer, mover o borrar sin romper otra.** Por eso sus componentes, su service y sus tipos viven dentro de ella, y no en carpetas globales por tipo.
- **Las dependencias van en un solo sentido.** `core/` y `shared/` nunca importan de `features/`, y dos features nunca se importan entre sí: lo que ambas necesitan sube a `core/` o a `shared/`.
- **Las páginas orquestan estado y HTTP; `shared/` solo recibe inputs y emite outputs.** Una página que crece se parte en componentes.
- **La lógica HTTP va en services.** Los componentes no inyectan `HttpClient`, así una pantalla se prueba con un doble del service y el contrato con la API vive en un solo lugar.
- **La lógica con estado que se repite va en funciones `injectX()`**, dentro de la feature dueña o en `shared/utils/` si la usan varias.
- **Una pieza de `shared/` se crea cuando una pantalla la necesita, con su spec**, no antes.

## Escritura de código

Las reglas generales de [`architecture.md`](architecture.md#código) también valen aquí: la solución más simple, sin comentarios, lo nativo antes que un paquete, las dependencias con su CLI y la guía oficial consultada en su versión actual.

### Angular

- **Las piezas de Angular se crean siempre con su CLI** (`ng g`), nunca a mano: componentes, services, guards, interceptors, pipes y directivas. Así nacen con su spec y con la configuración del proyecto; después se ajusta lo que pidan las reglas de este documento.
- **Todo estado que se ve vive en un signal.** La app no usa zone.js y los componentes son `OnPush`, así que un cambio fuera de un signal no se pinta. RxJS queda para lo asíncrono: HTTP, debounce, polling.
- **Las APIs actuales de Angular antes que las antiguas:** `inject()`, `input()` y `output()`, guards e interceptors como funciones, Signal Forms, y bindings `[class.x]` y `[style.x]` en vez de `ngClass` y `ngStyle`.
- **`protected` en lo que solo usa la plantilla y `readonly` en lo que no se reasigna**, para que la clase muestre qué es su API pública.
- **Un input no se llama como un atributo HTML global** (`title`, `hidden`, `lang`): el navegador también lo aplica al elemento, y un `title` muestra un tooltip sobre todo el componente. Se usa otro nombre, como `heading`.
- **`httpResource` se lee con `hasValue()` antes de `value()`**, porque `value()` lanza un error si la petición falló.
- **Una carga que depende de un parámetro cancela la anterior** (`rxResource`, `switchMap`), para que una respuesta lenta del mes viejo no pise la del nuevo. Toda suscripción manual lleva `takeUntilDestroyed`.
- **Cada ruta se carga con `loadComponent` y tiene `title`** (`<pantalla> · Arqueo`), porque es lo primero que anuncia un lector de pantalla al navegar.
- **Un parámetro de ruta inválido se rechaza con `canMatch`**, para que `/months/1999/13` muestre el 404 como cualquier URL que no existe.
- **Un espacio entre elementos inline se escribe `{{ " " }}`**, porque Prettier los junta y se pierde.

### Nombres

- **Los archivos se nombran como los genera la CLI**, que sigue la guía: en `kebab-case`, con componentes, directivas y services sin sufijo (`login.ts`, `auth.ts`), y guards, interceptors y pipes con el suyo separado por un guion (`auth-guard.ts`, `money-pipe.ts`). Las URLs también van en `kebab-case`.
- **Los tipos del contrato con la API van en `core/models/`.** Los demás tipos de objeto van en un `<archivo>.model.ts` junto a quien los usa, nunca dentro de un componente, service o guard.
- **Una pieza del design system es `Ui<Nombre>`, en `shared/ui/<nombre>/ui-<nombre>.ts`.** Si extiende un elemento nativo usa selector de atributo (`<button uiButton>`), para conservar su semántica y su accesibilidad. Se exporta desde `shared/ui/index.ts`, pero entre piezas se importa por ruta directa, para no crear ciclos.

## Datos, sesión y errores

### Datos

- **El frontend no calcula derivados.** Si un diseño necesita un total o un saldo que el endpoint no envía, se amplía la API: las reglas del negocio viven ahí y no se duplican en la vista. La excepción es la vista previa de lo que todavía no se guarda: la suma de los ítems de un asiento nuevo, su reparto (`previewShare`), que repite el redondeo y el tope de la API, y quién le debe a quién en una entrada (`IncomeOutcome`, y `TransactionLine` para elegir qué monto mostrar) o en una salida (`expenseOutcome`), que repite lo que cobra el [resumen del contacto](business-rules.md#las-cuentas-con-un-contacto). Si cambia uno, tiene que cambiar el otro.
- **Un `PATCH` lleva solo los campos que cambiaron.** Con `scope=following` la API pasa a los meses siguientes todo lo que llega, así que un campo sin cambios pisaría lo que se editó a mano en ellos.
- **Un dato secundario que falla no bloquea la pantalla.** Si no se pueden cargar los nombres de los contactos, el mes se muestra igual y la fila dice que tiene un contacto, sin nombre.
- **Un contacto desactivado se muestra, marcado como tal, donde ya estaba asignado**, para que la fila no parezca no tener contacto.
- **El mes actual se calcula con la [hora del negocio](business-rules.md#limitaciones-temporales), no con la del navegador:** quien está de viaje sigue viendo el mes de sus cuentas.

### Sesión

Los tokens y su rotación están en [`architecture.md`](architecture.md#autenticación-y-permisos). Aquí va lo que le toca al frontend.

- **El access token vive solo en memoria**, nunca en `localStorage` ni en `sessionStorage`, donde un script inyectado podría leerlo. Por eso cada recarga parte sin token y pide uno con el refresh antes de mostrar la primera pantalla; si falla, la app arranca como invitado, sin mostrar un error.
- **El token se envía solo a la API**, nunca a otros orígenes ni a archivos estáticos.
- **Hay un solo refresh a la vez**, compartido por las peticiones de una pestaña y serializado entre pestañas con `navigator.locks`. Dos a la vez usarían el mismo token, y la API podría tomarlo como un robo.
- **Un `409` del refresh se reintenta una vez**, con la cookie nueva que el navegador ya tiene. Un segundo `409` cuenta como un rechazo.
- **Solo un rechazo (`401` o `403`) del refresh cierra la sesión.** Un fallo de red, un `429` o un `5xx` no dicen nada sobre ella, y cerrarla haría perder el trabajo en curso.
- **Un refresh que empezó antes de cerrarse la sesión no guarda su token**, porque su respuesta puede llegar después y la sesión parecería seguir abierta.
- **El logout espera la respuesta antes de limpiar el estado local**, y lo limpia igual si la API no responde. Si limpiara antes y el request no llegara, una recarga devolvería la sesión que el usuario creyó cerrar.
- **El login vuelve al `returnUrl` solo si es una ruta interna**, para que un enlace armado no lo use para mandar a otro sitio.
- **La página que autoriza una app (`/connect/:uid`) va fuera del shell y pide sesión.** Muestra los dominios de la app y a dónde se vuelve, porque el nombre lo elige la propia app y podría imitar a otra.
- **Cambiar la contraseña no cierra la sesión actual**, así que la pantalla no manda al login; cerrar todas las sesiones sí.
- **Elegir la contraseña con un enlace sí limpia la sesión de ese navegador**, aunque sea de otra cuenta, y lleva al login. La página no sabe de quién es el enlace, así que la regla de los datos personales la revisa solo la API.
- **`password-policy.ts` repite la política de contraseñas de la API** (`common/passwords/`), para marcar cada regla mientras se escribe. Si cambia una, tiene que cambiar la otra.
- **Las páginas de error viven dentro del shell autenticado:** un invitado que pide una ruta que no existe pasa primero por el login.

### Errores

- **Los errores se muestran en español según su `code`**, con el mapa de `core/utils/error-messages.ts`. Un `code` nuevo en la API se agrega al mapa en el mismo cambio; mientras falte, se ve el `message` de la API, en inglés.
- **Los `409`, `422` y `429` los avisa el interceptor con un toast; las pantallas no los repiten.** Para el resto usan `reportHttpFailure`. El login y las páginas para recuperar la contraseña son la excepción: muestran todos sus errores en su propio aviso, porque fuera del shell no hay toasts.
- **Los `details` de un `422` no se muestran**, porque vienen en inglés: el formulario valida antes con sus propios mensajes.
- **Un `404` de algo que ya no existe se muestra como "no existe"**: se quita la fila o se muestra el estado vacío. Un `5xx` o un fallo de red muestran un error con reintento, nunca el vacío.

## Interfaz

### Idioma

- **Lo que lee el usuario va en español; el código y los nombres de los tests, en inglés.**
- **La interfaz habla como un libro contable:** "asiento" en vez de "fila", "entrada" y "salida" en vez de "ingreso" y "egreso", y "Libro" en la navegación. En el código siguen siendo `transaction`, `income` y `expense`.
- **Los montos se formatean con el locale `es-CL` y van con `tabular-nums`**, para que las cifras de una columna queden alineadas. Siempre con `money` o `signedMoney`, nunca con el pipe `currency`, que escribe los negativos como "$-15.000" en vez de "−$15.000".
- **Los montos parten ocultos en cada carga y al cerrar la sesión**, porque alguien puede estar mirando la pantalla; el ojo de la barra superior los muestra y no se recuerda. Por eso todo monto se pinta con `money`, `signedMoney` o `injectPrivateMoney()`, que lo tapan sin dejar ver su largo ni su signo. Tampoco lo puede contar el texto de al lado: "Total a mi favor" vuelve a "Total del mes" mientras están ocultos. Las excepciones son los formularios de edición (`alwaysVisibleMoney`), donde hay que ver lo que se corrige, y lo que se comparte con un contacto.
- **Una cuota se escribe "cuota 3 de 8"**, no "(3/8)", para que se lea igual en pantalla y en un lector.

### Estilo

- **El estilo es un libro contable moderno ("Libro abierto editorial"):** papel cálido, páginas blancas, tinta casi negra y mucho aire. Sin renglones de relleno, serifas, ornamentos, degradados ni resplandores: lo clásico se leía anticuado y lo genérico no se leía como libro.
- **Colores, sombras, radios y tamaños de texto fuera de la escala salen de los tokens** de `styles.css` y `styles/themes/`, nunca de valores sueltos ni de blanco o negro con alfa, para que un tema cambie la app entera desde un solo archivo.
- **Un color que identifica un rol no se usa para otro.** `income` y `expense` son solo para montos, y `success` y `danger` para estados: un gasto no es un error. `brand` es para lo que se toca o se marca, y `primary` para la acción principal. Los tokens `balance-*` son solo para el saldo que cierra el libro: cifra amarilla sobre negro en los dos temas, porque en contabilidad el saldo final va en amarillo, y más limpia que el ocre de `warning` para no confundirla con lo que falta pagar.
- **Nunca solo color.** Un monto lleva también su signo o su etiqueta, y un estado, su texto o su ícono: una persona con daltonismo no los distingue por el tono. Un total con etiqueta, como “Total salidas”, no lleva además el signo: un − ahí significa que el total es negativo de verdad.
- **Todo texto cumple un contraste de 4.5:1 en los dos temas, y el borde de un control, 3:1.** Al tocar un color se recalculan los dos. Sobre `primary` o `brand-solid` se usa su token `on-*`, nunca `text-white`, que de noche no contrasta.
- **El tema por defecto es el de día y no se sigue `prefers-color-scheme`:** la noche es una elección explícita que se recuerda. `ThemeService` es el único que lo cambia.
- **Las fuentes van autoalojadas, con su licencia al lado:** no se pide nada a otro dominio, y la OFL exige acompañarlas con su texto.
- **Ningún texto que se lea baja de 12px, y un campo mide al menos 16px en celular**, porque Safari en iOS hace zoom al enfocar uno más chico.

### Composición

- **Un componente compartido es el único dueño de lo que encapsula.** Botones, campos, avisos, diálogos y toasts se usan desde `shared/ui/`; si falta una variante, se agrega a la pieza. `UiDialog`, abierto con `DialogService`, es el único diálogo de la app, y las fechas se eligen con `UiDatePicker`, nunca con el campo nativo.
- **La pantalla del mes es un libro de dos páginas enfrentadas, entradas a la izquierda y salidas a la derecha.** En celular se ve una sola, elegida con un control, porque dos columnas aprietan los montos.
- **Tocar un asiento muestra su detalle, sin campos; editarlo es un paso aparte, con su botón.** Se abre mucho más para consultarlo que para cambiarlo, y así no se modifica por accidente.
- **Una entrada que debe un contacto muestra en el mes solo lo que esa persona paga**, porque es lo que se busca ahí; cómo se reparte se ve en su detalle.
- **Cada pantalla tiene un solo `h1`, visible en todos sus estados**, y la navegación queda siempre a mano para salir de un mes que no existe.
- **El lugar de un control lo decide si cambia datos o solo la vista.** Lo que crea o cambia datos va en la cabecera de lo que lo contiene, con una acción primaria y una secundaria como máximo, y el resto en un menú `⋯`. Lo que solo cambia la vista va en la barra de herramientas. En celular el control se adapta, pero no cambia de zona. La excepción es contraer una sección, que va en su cabecera porque actúa solo sobre ella.
- **Una sección contraída se recuerda por su tipo y su código, no por su id**, que cambia cada mes. El código solo no basta: es único dentro de un mes, pero otro mes puede usarlo en una sección del otro tipo.
- **En el mes, una sección se crea desde el título de su página y un asiento, al pie de su sección**, porque ahí ya se sabe de qué tipo es o a dónde va. En celular hay además un botón flotante para anotar un asiento, porque llegar al pie de la sección exige mucho scroll.
- **Los estados son completos.** El de carga tiene la forma del contenido, el vacío explica qué falta y ofrece una acción solo si existe, y el de error dice qué pasó y cómo salir.
- **La navegación usa enlaces (`routerLink`) y los botones quedan para acciones**, para que funcionen abrir en otra pestaña y el lector de pantalla.

### Formularios y acciones

- **El botón de enviar no se deshabilita por campos inválidos.** Al enviar se muestran los errores y el foco va al primero: un botón deshabilitado no explica qué falta. El error de un campo aparece cuando se tocó o al enviar, no mientras se escribe por primera vez.
- **Un campo que depende de otro aparece cuando aplica o cuando ya tiene un valor**, para que nunca se guarde algo que el usuario no ve.
- **Un error del servidor se oculta cuando el usuario cambia el valor que lo produjo**, para que el aviso no hable de datos que ya cambiaron.
- **Todo envío comprueba primero si ya hay uno en curso.** Deshabilitar el botón no basta, porque Enter en un campo envía igual. En una lista con un interruptor por fila, el control es por fila.
- **Una acción irreversible pide confirmación en un diálogo.** Si ya hay uno abierto, la confirmación reemplaza su pie en vez de apilar otro encima.
- **Un subformulario es un `fieldset`, nunca un `<form>` dentro de otro**, que el HTML no permite.

### Celular y accesibilidad

- **Toda acción se puede hacer con el dedo o con el teclado, y nada depende solo del hover.** Un objetivo táctil mide al menos 44px.
- **Qué se muestra lo deciden el tamaño de pantalla y el puntero a la vez** (`max-sm:` y `pointer-coarse:`), nunca solo el puntero: una ventana angosta con mouse tiene que funcionar igual que un celular. Para tamaños táctiles se usa `tap:`.
- **En celular se adapta la vista de escritorio, no se reemplaza por otra.** Los íconos de una fila pasan a un menú `⋯` que abre una hoja, y `ViewportService` decide entre hoja y popover, para que todo cambie en el mismo ancho.
- **Todo control tiene un nombre accesible que dice la acción** ("Cambiar a modo noche"), y dos enlaces distintos no se llaman igual.

### Trampas de los estilos

- **La raíz mide 14px**, así que las medidas en rem de Tailwind salen más chicas (`h-11` son 38,5px). Una medida mínima, como la táctil, se escribe en px.
- **`styles/ui.css` le gana a las utilidades de Tailwind**, porque no está en una capa de cascada: para cambiar el tamaño, el borde o el fondo de un `uiButton` o un `uiInput` hace falta `!` (`!pl-10`).
- **El scroll vive en `main`, no en la ventana.** Por eso lo restaura `appPageScroller` y no el router, y `sticky top-0` ya queda bajo la topbar.
- **`<main>` no lleva `isolate`:** dejaría las hojas inferiores atrapadas bajo el contenido.
- **Lo que flota abajo en celular se ubica con `--bottom-nav-height`, o con `--bottom-nav-offset` si está fuera del shell**, para no quedar bajo la barra de navegación.
- **`UiDialog` no se mueve a `body` cuando lo abre ng-primitives:** al abrirse otro overlay encima, como el calendario, el diálogo entero quedaría oculto para un lector de pantalla.
- **Los límites del date picker se llaman `minDate` y `maxDate`**, porque Angular no deja enlazar `min` y `max` junto a `[formField]`. Su etiqueta va afuera, con `uiFieldLabel` y no con `uiLabel`, que apuntaría a otro control.

## Producción y PWA

Cómo sirve la API el build, desde su mismo origen y con qué reglas, está en [`architecture.md`](architecture.md#frontend-servido-por-la-api).

- **El service worker guarda la app, nunca la API:** un saldo sacado de caché se vería como actual. `navigationUrls` también excluye `/api`; sin eso, abrir una URL de la API mostraría el frontend.
- **Una versión nueva se avisa, no se aplica sola**, porque recargar sin preguntar haría perder un formulario a medio llenar. El aviso no es un toast: pide una acción y también tiene que verse en el login.
- **`index.html` no lleva scripts inline ni handlers `on*`**, porque la CSP los bloquea. Por lo mismo `inlineCritical` está apagado en el build.
- **`public/theme.js` es la única lógica fuera de Angular.** Aplica el tema guardado antes del primer pintado; sin él, quien usa el modo noche vería un destello de día en cada carga. La API lo sirve sin caché por su nombre, así que no se renombra.

## Tests

- **Cada spec vive junto al archivo que prueba** (`*.spec.ts`). Los que recorren una pantalla entera como un usuario son `<pantalla>.interaction.spec.ts`.
- **Se prueba lo que se ve y lo que llega a la API, no los métodos internos.** Los controles se buscan por rol y nombre accesible (`getByRole`, `getByLabelText`), como los encuentra un lector de pantalla.
- **Todo test de HTTP termina con `httpTesting.verify()`**, y la API simulada falla ante una URL que no conoce, para que una petición de más no pase inadvertida.
- **Los tests son deterministas.** El reloj se fija cuando el código mide tiempo, y una espera fija solo sirve para comprobar que algo no ocurre. Los tests intermitentes se tratan igual que en [`architecture.md`](architecture.md#tests).
- **Lo que jsdom no trae y necesitan todos los specs va en `src/test-environment.ts`.** Un spec que lo define por su cuenta puede romper otro según el orden en que corren. Lo que necesita uno solo se simula con `vi.stubGlobal` y se restaura al terminar.

Trampas que hacen fallar un test sin una razón visible:

- **Lo que se pinta después de algo asíncrono se busca con `findBy*` o `waitFor`**, no con `getBy*`, que lee antes de que llegue. Los atributos de un menú o popover aparecen un ciclo después de abrirlo: antes de leerlos va `await fixture.whenStable()`.
- **jsdom no aplica Tailwind**, así que las versiones de escritorio y de celular de un control existen a la vez. Se acota con `within(...)` en vez de tomar el primero.
- **Un test que dispara un `401` tiene que terminar el refresh**, porque se comparte a nivel de módulo y sigue vivo aunque se cancele la petición.
- **Para probar toasts se registra el fixture como componente raíz** en `ApplicationRef.components`, porque ng-primitives lo busca ahí.
- **Una ruta inicial con query params se pasa con `router.parseUrl(url)`**, porque Testing Library no decodifica los de un string.

## Verificación

- **Una decisión de interfaz se respalda con guías de UX**, no con lo que uno recuerda.
- **Un cambio visual se revisa en tres casos:** escritorio con mouse (1440×900), ventana angosta con mouse (390px) y celular táctil emulado (390×844), en los dos temas. En ninguno puede haber desbordamiento horizontal, errores de consola ni, en los que se usan con el dedo, objetivos más chicos que el mínimo táctil.
- **Un cambio en `apps/web` termina con** `npm run typecheck`, `npm run build` sin warnings y los tests en verde.
