# Business Rules

Las decisiones del negocio que no se pueden inferir leyendo el código, con su razón. Son estables: definen qué puede hacer Arqueo, y si una cambia, cambia el código. Cómo se implementan está en [`architecture.md`](architecture.md), y lo que todavía no se construye es planificación y no va aquí.

## La instancia y sus cuentas

- **Arqueo es para una persona que administra sus finanzas y que puede dar una cuenta a quienes comparten gastos o deudas con ella, como su familia.** Quien ya entra a ver lo que debe puede llevar ahí también sus propias finanzas. Por eso cada instancia la monta alguien para sí y para quienes elija, no hay registro y las cuentas las crea el administrador. Una instancia que arranca sin ningún administrador activo crea uno.
- **Las finanzas de cada persona son solo suyas.** Por eso cada dato financiero tiene un dueño y nadie más lo ve, tampoco el administrador: administra cuentas, no finanzas. A quien le [comparten un contacto](#lo-que-debo) ve solo su propio resumen, lo mismo que ya podía recibir por correo, y nada más de las finanzas del dueño.
- **La cuenta de administrador es la cuenta personal de quien administra**, no una aparte que se usa solo para administrar: quien monta la instancia es el primero que lleva sus finanzas en ella. Por eso un administrador tiene lo mismo que un usuario más la administración de cuentas.
- **La instancia siempre necesita a alguien que la administre.** Puede haber varios administradores, y uno puede quitarle el rol, desactivar o borrar a otro, pero no al último administrador activo.
- **Una persona se identifica por su email**, aunque esté desactivada. Por eso no puede haber dos cuentas con el mismo email, y a quien vuelve se le reactiva la cuenta en vez de crearle otra.
- **El administrador decide quién entra a su instancia, así que solo él cambia el email de una cuenta.** Si cada uno pudiera cambiar el suyo, podría poner uno que no existe o el de otra persona, y a ella le llegarían cobros ajenos.
- **Una cuenta se da de baja de dos formas:** desactivarla quita el acceso y se puede revertir; borrarla es definitivo y se lleva todas sus finanzas.
- **El administrador da el acceso, no elige las contraseñas.** Por eso la inicial se genera y se le muestra una sola vez, para que se la haga llegar a la persona. Al resetear una, la anterior deja de servir y a la persona le llega un enlace para elegir otra, que él no ve; solo si la instancia no envía correos se genera y se le muestra como la inicial. A una cuenta desactivada no se le resetea la contraseña: primero se reactiva.
- **Quien olvidó su contraseña la recupera solo, con un enlace a su email.** Dura 1 hora, y el de un reseteo 24, porque esa persona no lo pidió y puede tardar en verlo. Sirve una sola vez y no inicia sesión.
- **Pedir un enlace no dice si existe la cuenta**, porque solo el administrador sabe quiénes están en la instancia. Por eso responde siempre lo mismo, y también calla cuando no envía otro porque la cuenta ya pidió uno hace menos de 5 minutos.
- **Un enlace pendiente deja de servir cuando cambia la contraseña o el email, o se desactiva la cuenta**, y reactivarla no lo revive. Pedir otro no anula los anteriores: si lo hiciera, cualquiera podría anular desde fuera el que mandó el administrador.
- **Una contraseña se cambia cuando alguien más pudo conocerla.** Por eso cambiarla cierra las demás sesiones de la cuenta y desconecta sus apps. La sesión que la cambia sigue abierta, porque acaba de demostrar que conoce la contraseña actual; un reseteo del administrador y recuperarla con un enlace las cierran todas.
- **Cada persona ve en qué dispositivos tiene su sesión abierta y puede cerrarlos**, uno, los demás o todos, para cortar el acceso de uno perdido o que no reconoce sin cambiar la contraseña.
- **Una contraseña no puede contener el nombre ni el email de la persona**, porque es lo primero que alguien probaría. La política rige al crearla o cambiarla, nunca al entrar, para no dejar afuera a quien tiene una antigua.

## La actividad de seguridad

- **Cada persona puede revisar qué pasó con el acceso a su cuenta, y el administrador, con el de todas.** Por eso se registran los ingresos, los intentos fallidos, los cambios de contraseña, los enlaces para recuperarla, las sesiones y apps que se cierran o conectan y lo que hace un administrador sobre una cuenta, nunca finanzas. Cerrar la propia sesión al salir y renovarla no se registran, porque son rutina y taparían lo que importa.
- **Nadie puede editar ni borrar un registro**, tampoco el administrador, porque también cuenta lo que él hizo.
- **La persona ve que un administrador tocó su cuenta, pero no quién ni desde dónde**, porque la IP y el dispositivo son datos del administrador.
- **Un intento con un email sin cuenta se guarda con ese email completo y solo lo ve el administrador**, para que reconozca a quien se equivocó al escribirlo o un ataque.
- **Borrar una cuenta blanquea sus registros en vez de borrarlos**, por la ley chilena de protección de datos personales: quedan el evento y la fecha, sin nada que lleve a la persona, también donde fue ella quien hizo algo sobre otra cuenta. Por lo mismo la cuenta recuerda sus emails anteriores: alguien puede seguir intentando entrar con uno de ellos, y ese registro también es de la persona.

## Las versiones

- **Cada instancia se actualiza cuando quiere quien la administra.** Por eso sus novedades son las de la versión que tiene instalada y las anteriores: contar algo que todavía no está ahí haría buscarlo en vano.
- **El aviso de una versión nueva es solo para quien administra**, porque es quien puede actualizar.
- **Solo avisa cuando cambia X o Y en X.Y.Z.** Una función publicada que aún no es parte de una versión, o un parche, no interrumpe a nadie. Quien cierra el aviso no lo vuelve a ver hasta la versión siguiente.
- **Buscar una versión nueva no puede contar nada de la instancia**, porque Arqueo no tiene telemetría. Por eso solo se lee el último release público del repositorio, y se puede apagar.

## Las apps conectadas

- **Una persona puede dejar que un asistente, como Claude, lleve sus finanzas con ella.** Por eso cada app pide permiso en una pantalla que dice quién es y qué podrá hacer, y se le pregunta en cada conexión nueva. Quien la autoriza elige si solo puede ver o también modificar.
- **Una app conectada solo ve finanzas, y solo las de quien le dio permiso.** Nunca el perfil, la contraseña ni la administración de cuentas, aunque quien la conecte sea administrador.
- **Una app conectada anota, corrige y borra lo del día a día, no la estructura del libro.** Por eso borrar meses, secciones o contactos y configurar las secciones, y cerrar o abrir un mes, se hace solo en la web: un error ahí se lleva mucho más que un asiento.
- **Una conexión dura 30 días** y después se vuelve a pedir permiso, para que una app olvidada no conserve el acceso para siempre. Cambiar la contraseña, o que la cuenta se desactive o se borre, la corta antes. Cerrar las sesiones no la corta: una app se desconecta aparte.
- **Quien dio el permiso puede quitarlo cuando quiera.** Por eso ve sus apps conectadas en su cuenta y desconectar una rige de inmediato. Lo que la app ya anotó se queda, porque son sus finanzas y no de la app.

## Los meses

- **Las finanzas se llevan mes a mes, y cada mes es de una sola persona.** Por eso las secciones, las filas y los ajustes cuelgan del mes. Solo las series, que cruzan meses, y los contactos, que se usan en muchos, son directamente de la persona.
- **Arqueo parte con el estado actual, sin migrar la historia, y sirve también para proyectar.** Por eso se puede crear cualquier mes, pasado o futuro, y no hay que crearlos en orden.
- **Un mes nuevo parte como el anterior.** Por eso, al crear un mes, se copian las secciones del mes existente más cercano: el anterior más reciente o, si no hay, el siguiente. El primer mes de un usuario parte vacío, sin secciones predefinidas: cada persona arma las suyas.
- **Cada persona ordena su mes y espera encontrarlo igual en el siguiente.** Por eso crear un mes conserva el orden de las secciones y, dentro de cada sección, el de las filas que se copian, y lo que se agrega sin indicar un orden va al final: una sección al final del mes y una fila al final de su sección, también la que llega a un mes siguiente desde otro. Ordenar las filas de una sección cambia solo ese mes, aunque sean de una serie.
- **Un mes que ya se revisó no debe cambiar por accidente.** Por eso se puede cerrar: queda de solo lectura, con sus secciones, asientos, pagos y ajustes, y tampoco se elimina. Se puede abrir de nuevo cuando haga falta, sin perder nada, y se puede cerrar cualquier mes en cualquier orden. Leerlo, copiarlo a un mes nuevo y enviar sus resúmenes sigue igual, porque nada de eso lo cambia.
- **Un cambio hecho desde otro mes tampoco entra a uno cerrado.** Por eso crear, editar, cortar o borrar una serie en este y los siguientes meses se salta los cerrados, cambia los abiertos y dice cuáles se saltó. Las filas que quedan en un mes cerrado siguen en su serie aunque se haya cortado antes.

## Las secciones

- **Cada mes agrupa sus montos en secciones de ingreso o de egreso, y lo que cambia en un mes no debe reescribir los anteriores.** Por eso las secciones son de cada mes: cambiar el nombre o la configuración de una sección afecta solo ese mes y los que se creen copiándolo después.
- **Una misma sección tiene que poder seguirse a lo largo de los meses, aunque cambie de nombre.** Por eso cada sección tiene un código que la une con la del mismo código en otros meses: sale del nombre al crearla y no cambia al renombrarla, para que un cambio de nombre no corte su historia. Al crear una sección, quien la crea elige con cuál de los meses anteriores se conecta, o la deja como una sección nueva aunque se llame igual que otra.
- **Dejar de usar una sección es no tenerla en los meses siguientes.** Por eso no se archiva: se quita de los meses en que ya no va, y crearla de nuevo con el mismo código la reconecta con su historia.
- **Borrar una sección con asientos borra también lo anotado en ella ese mes.** Por eso se rechaza salvo que se pida expresamente. Es lo mismo que borrar cada fila solo de este mes: las series siguen abiertas y los otros meses no cambian.
- **Algunos montos ya vienen incluidos en otro que se cuenta**, como las suscripciones que se cargan a una tarjeta cuyo pago ya se anota como egreso. Por eso una sección, de ingreso o de egreso por igual, puede no sumar al total: su subtotal se ve, pero no se cuenta dos veces. Lo mismo pasa con las compras en cuotas que vienen en el pago de la tarjeta: quien las anota registra el pago de la tarjeta ya descontadas, y el sistema no lo concilia.

## Los montos y la parte de cada uno

- **Un gasto compartido se anota por lo que cuesta, no por lo que le toca pagar a uno.** Por eso cada fila guarda el monto real y la parte de su dueño, en porcentaje o como monto fijo, para que funcionen repartos que no son mitad y mitad. En una sección de egreso la parte se define en la sección y cada fila puede cambiarla; sin indicar nada, la parte es el monto completo.
- **La parte de una sección es siempre un porcentaje.** Un monto fijo en la sección se aplicaría a cada fila por separado, pero se lee como un total de la sección. Por eso el monto fijo solo se indica en una fila o en un ítem.
- **Una entrada es toda de quien la recibe, salvo que se diga lo contrario en ella.** Por eso la parte por defecto de una sección de ingreso no se aplica: solo la parte de la fila, o la de sus ítems, reparte una entrada.
- **La parte de la otra persona no es un ingreso de quien anota el gasto**: la paga ella directamente. Por eso los subtotales y los totales del mes usan solo la parte propia.
- **Un monto puede ser negativo**, como una deuda que se va descontando. Por eso los montos de las filas y de sus ítems tienen signo.
- **Las dos partes de un gasto tienen que sumar el total, también con montos negativos.** Por eso la parte propia se redondea a peso hacia afuera del cero (2,5 pesos son 3 y −2,5 son −3), y la otra persona recibe el total menos esa parte.
- **La parte fija es un valor absoluto y no puede pasar del monto.** Por eso toma el signo del monto y se topa en él: si el monto baja a menos que la parte fija, la fila simplemente cuenta completa, y un monto de cero tiene parte cero, sin error.
- **Un monto que se compone de varios debe poder explicarse.** Por eso una fila puede tener ítems de detalle, en un solo nivel, cada uno con su descripción, su monto con signo, su fecha y, si corresponde, la parte que se divide.
- **Con ítems, la parte propia de la fila es la suma de la parte de cada ítem.** Por eso la parte de la fila y la de su sección dejan de aplicar, y un ítem sin parte propia cuenta completo: cada compra del detalle se reparte (o no) según lo que realmente se compartió.
- **El monto de una fila con ítems lo dan sus ítems, no se escribe a mano.** Por eso editarlo directamente se rechaza y la suma se recalcula con cada ítem que se agrega, cambia o borra. Al borrar el último ítem la fila queda en cero, lista para recibir otros ítems o un monto a mano.
- **Una fila tiene un monto propio o ítems, nunca los dos.** Por eso una fila sin ítems solo acepta el primero si está en cero: si tuviera un monto, la suma de los ítems lo reemplazaría sin que nadie lo notara.
- **Una cifra tiene que poder mostrarse exacta.** Por eso se rechaza el cambio que deje una parte propia, o la consulta de un resumen con un total, fuera del rango de enteros que se representan sin perder precisión, en vez de mostrar un valor aproximado.
- **La fecha de una fila es opcional**, porque muchos gastos son del mes y no de un día. La de sus ítems no, porque cada uno es una compra.
- **La fecha de una fila o de un ítem no se limita al mes en que se anota.** Por eso una compra de fin de mes puede quedar en el mes siguiente, que es cuando se paga.
- **"Pagado" marca un egreso que ya salió del bolsillo.** Por eso solo se marcan las filas de egreso: un ingreso no se paga. Al marcarla se registra el momento, y al desmarcarla se borra; volver a marcar lo que ya estaba pagado no cambia esa fecha. Una sección se puede marcar completa de una vez, pero no desmarcar: eso borraría las fechas de pago de todas sus filas.
- **Hay gastos que se pagan solos**, como los servicios con cargo automático a una tarjeta. Por eso una sección de egreso puede marcarse como de pago automático: sus filas siguen contando como egreso, pero no se marcan una por una ni quedan por pagar. No se guardan como pagadas, para no inventar una fecha de pago y para que cada fila conserve su marca si la sección deja de pagarse sola. En una sección de ingreso no tiene efecto.

## Las series

- **Hay gastos que se repiten cada mes y compras que se pagan en cuotas.** Por eso una fila puede ser parte de una serie: recurrente, que sigue mientras nadie la corte, o en cuotas, que termina sola con la última. La serie nace al marcar una fila como recurrente o como cuota, y quien anota nunca elige a qué serie pertenece una fila: la crea el sistema.
- **Algunas secciones son casi siempre gastos fijos.** Por eso una sección puede marcar que sus filas nuevas nazcan recurrentes, y una fila que no indica si es recurrente toma ese valor de su sección. Marcarla no cambia las filas que ya tiene, porque pueden ser gastos de una sola vez: la interfaz pregunta si también se repiten.
- **Una compra en cuotas se anota por su nombre y su número.** Por eso la descripción guarda solo el nombre ("CMR") y el número de la cuota y el total van aparte, sin armar el texto "(3/12)": renombrar la compra no rompe la numeración y cada pantalla decide cómo mostrarla. Una compra puede empezar a anotarse en una cuota intermedia, como la 7 de 8, porque Arqueo parte con el estado actual.
- **El número de una cuota lo da el calendario.** Por eso en otro mes la cuota es la de la fila de referencia más los meses que hay entre ambos, aunque falte la fila de un mes intermedio. Un mes cuya cuota pasaría del total no recibe la fila, y crear la última cuota, por cualquier camino, cierra la serie. Borrar el mes de la última cuota la vuelve a abrir, para que la cuota regrese si ese mes se crea de nuevo.
- **Un mes nuevo trae lo que se repite.** Por eso al crear un mes se crea en él la fila de cada serie a partir de su fila más reciente anterior a ese mes, aunque no sea la del mes del que se copian las secciones: así borrar la fila de un solo mes no corta la serie. Una serie abierta sigue; una cerrada solo llena un mes intermedio, si tiene filas después de él. Solo se arrastra hacia adelante: un mes anterior a todos los existentes nace sin filas.
- **Cada mes tiene su propio detalle de lo que se repite.** Por eso la fila que una serie crea en otro mes copia la descripción, el monto, la parte y las notas, pero nace sin pagar, sin fecha y sin ítems. Una fila recurrente que se compone de ítems nace en cero, porque su monto era la suma de lo que se anotó ese mes; una cuota conserva el suyo, que es el mismo todos los meses. Su lugar en la sección se decide en el mes destino: al crear el mes conserva el orden relativo que tenía en su origen, y en un mes que ya existía va al final, para no meterse entre las filas que ahí ya están ordenadas.
- **Una fila de una serie va en la sección que sigue a la suya en ese mes.** Por eso se ubica en la sección del mismo código del mes destino. Si ese mes no la tiene, el mes se salta sin cambiar nada en él; al crear un mes se salta en silencio, y cuando el cambio lo pidió quien anota, se le dice qué meses se saltaron.
- **Un cambio en una serie puede ser solo de este mes o también de los siguientes.** Por eso crear, editar o borrar una fila recibe su alcance, y por defecto es solo este mes. Los meses siguientes son los que ya existen después del de la fila, nunca los anteriores. En una fila sin serie el alcance no cambia nada.
- **Crear una fila de una serie para este y los siguientes meses es anotarla de una vez donde ya hace falta.** Por eso se crea también en cada mes siguiente existente, con las reglas de copia, de sección y de número de cuota de arriba.
- **Editar una fila para este y los siguientes meses es corregir la serie.** Por eso la descripción, el monto, la parte y la sección que se cambian pasan a las filas de la misma serie en los meses siguientes, aunque se hayan editado a mano. Las notas, la fecha, el pago y el orden son de cada mes y nunca pasan. En un mes cuya fila tiene ítems el monto lo dan sus ítems y no se toca, pero lo demás sí. La parte pasa completa, con su tipo y su valor, para que ninguna fila quede con una parte a medias.
- **Dejar de repetir algo es cortar la serie desde ese mes.** Por eso marcar como no recurrente una fila de una serie, de cualquier tipo, cierra la serie y borra sus filas de los meses siguientes, y la fila queda en la serie como su último registro. Borrar una fila solo de este mes deja seguir la serie; borrarla de este y los siguientes borra también las filas siguientes de la serie y la cierra.
- **Lo que se vuelve a repetir es una serie nueva.** Por eso marcar como recurrente una fila sin serie, o una de una serie ya cerrada, empieza una serie nueva y la fila pasa a ella; en una serie recurrente abierta no cambia nada. Marcar como cuota una fila sin serie la convierte en la cuota indicada.

## Los contactos

- **Un contacto es alguien con quien se llevan cuentas, no un usuario.** Por eso no tiene login, es solo de quien lo anota y dos pueden llamarse igual. Aunque esa persona tenga una cuenta, siguen siendo dos cosas: borrar la cuenta no toca el contacto ni su historia.
- **El alias y el email de un contacto son solo datos.** Por eso son opcionales y no lo conectan con la cuenta de un usuario, aunque el email coincida: mostrarle algo a esa cuenta [lo decide siempre el dueño](#lo-que-debo). El email identifica a una persona, así que no se repite entre los contactos del mismo dueño, aunque uno esté desactivado; el alias sí puede repetirse.
- **Dejar de llevar cuentas con alguien no borra lo que ya hubo.** Por eso un contacto se desactiva y se reactiva: desactivado sigue en las filas, secciones, ajustes y resúmenes que ya lo tenían, y no se puede asignar a nada nuevo. Mantenerlo donde ya estaba no es asignarlo, así que editar otra cosa de ese registro no se rechaza.
- **Eliminar un contacto es definitivo y no puede cambiar lo que ya hubo.** Por eso solo se elimina uno desactivado que no se usa en ningún mes ni en ninguna serie: sin él, las cuentas de esos meses quedarían sin la persona a la que corresponden. Una compra que ya no tiene filas en ningún mes no cuenta como uso, y se borra con él.
- **Con una misma persona se suele compartir una sección entera.** Por eso la sección tiene un contacto por defecto, que recibe el resto de sus filas (el monto menos la parte propia), y una fila puede mandar su resto a otro contacto.
- **Hay personas que deben seguido.** Por eso en una sección de ingreso el contacto por defecto es quien debe sus filas, y así cada fila que se anota ahí es una deuda suya; una fila puede indicar a otra persona, pero no a nadie. No recibe el resto de una entrada repartida: eso se decide fila por fila, con su propio contacto.
- **Quién debe una fila es distinto de con quién se comparte.** Por eso una fila puede tener además un contacto propio, el que la paga o la debe, y las dos cosas no se afectan entre sí. En un gasto la interfaz no lo ofrece, solo deja quitarlo: lo que se paga por otra persona se anota con parte propia 0 y el resto a ese contacto, para que no cuente como gasto propio.
- **Lo que se repite se repite con las mismas personas.** Por eso la fila que una serie crea en otro mes copia sus dos contactos aunque estén desactivados, porque es la misma cuenta que sigue, y un cambio de contacto pasa a los meses siguientes con el mismo alcance que la parte. Un mes nuevo, en cambio, copia el contacto por defecto de una sección solo si sigue activo: ese contacto decide sobre filas que todavía no existen.

## El deudor de una cuota

- **A veces otra persona devuelve parte de una compra en cuotas propia**, como quien paga 210.000 de una cuota de 510.000. Lo que devuelve es un ingreso. Por eso marcar el deudor crea su propia fila en la sección de ingreso elegida, con el nombre de la compra y el del contacto, el mismo número de cuota y el monto que devuelve, en una serie gemela que avanza cada mes como cualquier otra. Solo una cuota puede tener deudor.
- **La fila del deudor es una fila más.** Por eso sigue la parte de su sección, se edita por separado, y renombrar la compra no la renombra: el texto se arma al crearla o al cambiar de contacto. El deudor de un mes se lee de su fila de ese mes, y solo si no la tiene, de la serie.
- **Cambiar el deudor sigue el alcance de la serie.** Por eso el monto, el contacto y la sección cambian en la fila gemela de este mes o también en las siguientes, y se crea la que falte, sin pasar del mes en que se cortó la cuota. Un mes sin la sección se informa como saltado aunque la cuota sí haya cambiado en él, para que se revise.
- **Quitar el deudor no borra lo que ya devolvió.** Por eso se borran las filas gemelas desde este mes y las anteriores quedan. Quitarlo solo de este mes borra solo esa fila y la serie gemela sigue, salvo que fuera la única. Volver a poner un deudor sigue la misma serie gemela.
- **Sin cuota no hay nada que devolver.** Por eso cortar la serie original, o borrarla de este y los siguientes meses, hace lo mismo con la gemela. Borrar la cuota de un solo mes deja la fila del deudor, porque lo que debe no depende de que esa fila esté anotada.

## Las cuentas con un contacto

- **El resumen de un contacto dice cuánto le toca pagar este mes.** Por eso suma tres grupos: lo que se comparte con esa persona, la parte propia de las filas que debe y los ajustes. Incluye las secciones que no cuentan en el total del mes, porque la deuda existe igual.
- **De una entrada repartida, quien anota recibió todo el dinero y le debe su parte a la otra persona.** Por eso ese resto se descuenta de lo que esa persona debe, al revés que el de un gasto. Por lo mismo, a quien debe esa entrada se le cobra completa. Si es la misma persona, no se descuenta y se le cobra solo la parte propia; si el resto no es de nadie en particular, también, porque a cada uno se le paga por separado.
- **La otra persona tiene que poder revisar sus cuentas sin entrar a Arqueo.** Por eso el resumen se le puede enviar a su email, si el contacto tiene uno. Lo envía a mano el dueño y confirma antes la dirección, porque un correo no se puede deshacer; una app conectada no puede enviarlo. Puede llevar copia a otras personas, visible para todos, para que el contacto sepa quién más ve sus cuentas. Si el contacto responde, le llega al dueño, así que ve su email.
- **Quien comparte una sección puede querer enterarse de cada cambio sin esperar el resumen.** Por eso una sección puede avisar por correo a su contacto por defecto cuando se añade o borra un asiento o cambia su monto, con la sección ya actualizada. Es la excepción al envío a mano: el dueño lo activa por sección, en la web, y desde ahí también avisan los cambios que haga una app conectada. Pide un contacto activo con email, y cambiar de contacto lo apaga, para no escribirle a alguien que nadie eligió avisar.
- **Anotar varias cosas seguidas es un solo aviso.** Por eso el correo sale cuando la sección lleva 5 minutos sin cambios y los cuenta todos juntos, uno por sección. Lo que se deshace en ese rato no se cuenta. Un cambio que también pasa a los meses siguientes avisa solo por el mes en que se hizo, y lo dice.
- **Editar un asiento avisa solo si cambia su monto o la parte del contacto**, porque es lo que cambia la cuenta entre los dos. El nombre, la fecha, las notas, el orden o el pago no avisan.
- **El aviso muestra solo lo que es de ese contacto**, porque el resto de la sección son finanzas del dueño o de otra persona. Por eso tampoco avisa un asiento ajeno. A diferencia del resumen, sí dice el nombre de la sección, porque es de ella de la que avisa.
- **El correo, la imagen que se comparte y la vista ["Lo que debo"](#lo-que-debo) dicen lo mismo**, para que el contacto no vea dos versiones de su cuenta. Están escritos tres veces, en `composeSummaryEmail` de la API y en `summaryPicture` y `debtView` del frontend: si cambia uno, cambian los otros. La vista solo cambia el punto de vista: habla quien lee y nombra al dueño.
- **No toda cuenta con alguien es un gasto o un ingreso**, como un saldo a favor que quedó del mes anterior. Por eso un ajuste es una línea con signo que solo existe en el resumen del contacto: no suma a los totales del mes ni se copia al siguiente. Los ajustes de un contacto desactivado se pueden corregir y borrar, pero no agregar.

## Lo que debo

- **Quien tiene una cuenta puede ver lo que debe sin esperar un correo.** Por eso cualquiera puede compartir un contacto suyo, y quien entra con el email de ese contacto ve, en solo lectura y en vivo, su resumen de cada mes. Si varias personas comparten con la misma cuenta, ve lo de cada una por separado.
- **Compartir lo decide siempre el dueño del contacto**, porque abre toda la historia que tiene con esa persona. Por eso crear una cuenta con el email de un contacto no comparte nada por sí solo, y se puede dejar de compartir cuando se quiera, con efecto inmediato.
- **Compartir no dice si existe una cuenta con ese email**, porque solo el administrador sabe quiénes están en la instancia. Por eso responde igual en los dos casos, y si la cuenta se crea después, también lo ve. El email basta para reconocer a la persona porque [solo el administrador los asigna](#la-instancia-y-sus-cuentas).
- **Cambiar el email de un contacto deja de compartirlo**, para no mostrarle toda la historia a otra persona por un email mal escrito.
- **La vista nombra al dueño por su cuenta y no muestra cómo organiza sus finanzas.** Por eso no salen sus secciones, sus notas ni el nombre o alias que le puso al contacto. Pedir un mes o una persona que no corresponde responde igual que si no existiera.
- **Un mes futuro es una proyección del dueño, no una cuenta.** Por eso solo se ven el mes actual y los pasados, y solo los que tienen algo que mostrar.
- **Desactivar el contacto no corta el acceso**, porque lo que ya hubo sigue siendo su cuenta. Para cortarlo se deja de compartir, y eso se puede hacer también con el contacto desactivado.
- **Solo se ve lo de alguien que todavía puede cortarlo.** Por eso, mientras la cuenta del dueño está desactivada, nadie ve lo que compartió, y vuelve si se reactiva.
- **Una app conectada no ve lo que uno debe**, porque son finanzas de otra persona, que no le dio permiso.

## El resumen del mes

- **El balance del mes es lo que entra menos lo que sale.** Los ingresos suman la parte propia de las secciones de ingreso que cuentan en el total, los egresos suman la parte propia de las secciones de egreso que cuentan en el total, y el balance es la diferencia. Los totales se calculan al consultar y no se guardan, para que nunca queden desfasados de sus filas.
- **Por pagar es lo que uno todavía tiene que pagar.** Por eso suma la parte propia de las filas sin pagar de los mismos egresos que cuentan en el balance, sin las secciones que se pagan solas.
- **Un porcentaje sobre los ingresos solo significa algo con ingresos positivos.** Por eso, con ingresos de 0 o negativos, no hay porcentaje. Se calcula para todas las secciones, también las de ingreso y las que no cuentan en el total, porque sirve para comparar cuánto pesa cada una.
- **Las cifras del resumen se redondean igual que la parte propia.** Por eso el porcentaje lleva un decimal, con la mitad hacia afuera del cero (18,25 son 18,3 y −18,25 son −18,3).

## Limitaciones temporales

No son reglas: simplifican la primera versión y pueden cambiar sin contradecir nada de lo anterior.

- **Arqueo asume Chile.** Los montos son pesos chilenos, enteros y sin otras monedas, y las fechas se cuentan en hora de Santiago.
- **El administrador ve la contraseña inicial de cada cuenta**, y la de un reseteo si la instancia no envía correos, así que podría entrar como esa persona hasta que la cambie.
- **Una cuota no se corrige una vez anotada:** no cambia su número ni su total, ni pasa a ser recurrente, y una fila recurrente no pasa a ser cuota. Para corregirla se borra y se anota de nuevo.
- **El resto de un gasto compartido va completo a una sola persona.**
