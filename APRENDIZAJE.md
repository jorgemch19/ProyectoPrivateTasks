# Private Tasks — aprendizaje

Lo que voy aprendiendo en cada fase, explicado con palabras sencillas.

## Fase 0 — Arquitectura

- **Frontend y backend.** El frontend es lo que se ejecuta en el navegador y veo en pantalla (React). El backend es el programa del servidor que guarda los datos y decide las reglas (FastAPI). Se reparten el trabajo: el frontend pinta y pregunta, el backend decide.
- **API REST.** La forma en que frontend y backend se hablan: peticiones con un verbo (`GET` leer, `POST` crear, `PATCH` cambiar, `DELETE` borrar) y una dirección (`/api/tasks/42`).
- **JSON.** El formato de texto en el que viajan los datos: `{"titulo": "Comprar pan", "completada": false}`.
- **Base de datos (PostgreSQL).** Donde se guardan los datos de forma duradera, en tablas con filas y columnas, como una hoja de cálculo muy estricta.
- **ORM (SQLAlchemy).** Traduce entre clases de Python (`Tarea`) y tablas de la base de datos, para no escribir SQL a mano.
- **Migración (Alembic).** Un cambio en la forma de las tablas guardado como un paso numerado, para poder aplicarlo en el VPS sin perder los datos.
- **Transacción.** Varios cambios que se guardan juntos: o todos o ninguno. Sirve para no dejar las cosas a medias si algo falla.
- **Contenedor (Docker).** Una caja que lleva un programa con todo lo que necesita para funcionar. Docker Compose arranca varias cajas juntas con un solo comando.
- **Proxy inverso (Caddy).** La única puerta abierta a internet. Pone el HTTPS y reparte las peticiones: la app a un sitio, `/api` al backend.
- **HTTPS.** La conexión cifrada (el candado del navegador). Nadie en medio puede leer lo que se envía.
- **Hash de contraseña.** Una "huella" de la contraseña que no se puede revertir. Se guarda la huella; al entrar se calcula la huella de lo que escribo y se comparan.
- **Cookie de sesión.** Un identificador que el servidor le da al navegador al entrar y que el navegador devuelve solo en cada petición. `HttpOnly` impide que el código de la página la lea.
- **Borrado suave.** No eliminar la fila, sino marcarla con `borrada_en`. Permite deshacer.
- **Cambio optimista.** La pantalla muestra el cambio al instante sin esperar al servidor; si el servidor falla, se vuelve atrás y avisa.
- **PWA y service worker.** Una web que se puede instalar como app. El service worker es un pequeño programa que guarda los archivos en el móvil para que la app abra sin conexión.
- **Desarrollo y producción.** Desarrollo es mi ordenador, donde pruebo y todo se recarga al guardar. Producción es el VPS, donde la uso de verdad.

## Fase 1 — Versión mínima: listas y tareas

### Docker en el día a día

- **`compose.yml`.** La "receta del edificio": qué contenedores hay (`db`, `backend`, `frontend`), cómo se conectan y en qué orden arrancan. `docker compose up` los levanta todos.
- **`Dockerfile`.** La receta de *un* contenedor: qué sistema lleva, qué librerías instala y qué ejecuta.
- **Imagen y contenedor.** La imagen es el molde (se crea con `--build`); el contenedor es lo que está en marcha a partir de ese molde.
- **Volumen con nombre (`datos-db`).** Una carpeta que gestiona Docker y que sobrevive aunque se borre el contenedor. Por eso los datos siguen ahí tras `docker compose down`. (Solo se pierden con `docker compose down -v`.)
- **Carpeta compartida (bind mount).** `./backend:/app` hace que el contenedor vea mis archivos tal cual. Al guardar en VS Code, el cambio llega al contenedor sin reconstruir nada.
- **Polling.** En Windows, los avisos de "este archivo ha cambiado" no llegan dentro del contenedor. Polling significa revisar los archivos cada poco tiempo para notarlo igualmente.
- **Healthcheck.** Una pregunta periódica ("¿estás listo?") a un contenedor. El backend no arranca hasta que PostgreSQL responde que sí.
- **Variables de entorno y `.env`.** Valores (como contraseñas) que se le pasan al programa desde fuera, en vez de escribirlos en el código. `.env` no se sube a GitHub; `.env.example` es la plantilla que sí se sube.

### Backend

- **Modelo (SQLAlchemy).** Una clase de Python que representa una tabla. `Mapped[str]` dice el tipo de cada columna.
- **Esquema (Pydantic).** La forma de los datos que entran y salen. Si el título llega vacío, Pydantic lo rechaza con un **error 422** ("los datos no son válidos") antes de que llegue a las reglas.
- **Servicio.** La función que aplica una regla del spec (por ejemplo, "una tarea nueva aparece la primera"). Las rutas solo reciben la petición y llaman al servicio.
- **Ruta o endpoint.** Una dirección de la API con su verbo: `POST /api/tasks`. Es la "ventanilla" del backend.
- **Códigos de respuesta.** `200` bien, `201` creado, `204` hecho sin nada que devolver, `404` no existe, `422` datos no válidos, `500` error del servidor.
- **Inyección de dependencias (`Depends`).** FastAPI prepara por mí lo que la ruta necesita (una sesión de base de datos) y la cierra al acabar. En las pruebas se cambia por otra que usa la base de datos de pruebas.
- **Migración en la práctica.** `0001_listas_y_tareas.py` tiene dos partes: `upgrade` (crear las tablas) y `downgrade` (deshacerlo). `alembic upgrade head` aplica las pendientes. `alembic check` confirma que las tablas coinciden con los modelos.
- **Posición.** Para que la tarea nueva salga primera, recibe un número de posición más pequeño que el de todas las demás (`mínimo - 1`).

### Frontend

- **Componente.** Una pieza de pantalla escrita como función que devuelve lo que se ve (`Columna`, `FilaTarea`). Recibe datos por *props*.
- **Estado (`useState`).** Datos que cambian y redibujan el componente, como el texto que estoy escribiendo.
- **Hook.** Una función de React que empieza por `use` (`useState`, `useTareas`). Esa palabra es una convención obligatoria: así React y las herramientas los reconocen. Por eso se llaman `useTareas` y no `usarTareas`.
- **Caché de TanStack Query.** Guarda lo que llega del backend con una clave (`["tareas", idLista]`). Si dos componentes piden lo mismo, solo se pide una vez. "Invalidar" una clave significa "vuelve a pedirlo".
- **Query y mutation.** Una *query* lee datos (GET); una *mutation* los cambia (POST, PATCH, DELETE).
- **Cambio optimista, por dentro.** `onMutate` guarda cómo estaba la lista y pinta el cambio. `onError` restaura lo guardado y muestra el aviso. `onSettled` vuelve a pedir los datos al servidor para quedar sincronizados.
- **Contexto de React.** Un "tablón" que comparte algo con toda la app sin pasarlo de mano en mano. El aviso de error funciona así: cualquier parte puede pedir `avisarError(...)`.
- **Proxy de Vite.** En desarrollo, Vite reenvía `/api/...` al backend. El navegador ve una sola dirección.
- **i18n.** Los textos están en `es.json` y el código usa `t("tareas.anadir")`. Gracias a `i18next.d.ts`, TypeScript avisa si escribo una clave que no existe.

### Pruebas automáticas

- **pytest.** Ejecuta las funciones que empiezan por `test_`. Cada `assert` es una comprobación: si no se cumple, la prueba falla.
- **Fixture.** Preparación reutilizable para las pruebas (`cliente`, `crear_lista`). pytest la da a cada prueba que la pide por su nombre.
- **Base de datos de pruebas.** `privatetasks_test` se vacía antes de cada prueba. Así las pruebas no dependen unas de otras ni tocan mis datos.
- **Vitest y Testing Library.** Pintan un componente en un navegador simulado (jsdom) y lo usan como lo haría una persona: escribir, pulsar Intro, hacer clic.
- **Mock (fetch falso).** Sustituir el backend por una función que responde lo que la prueba necesita, por ejemplo un error 500 para comprobar el aviso.

## Fase 2A — Inicio de sesión (backend)

### Contraseñas y sesiones

- **Hash con Argon2.** Argon2 convierte la contraseña en una huella como `$argon2id$v=19$m=65536...`. Es lento *a propósito*: a mí no me importa esperar una fracción de segundo al entrar, pero a quien intente adivinar millones de contraseñas le cuesta muchísimo. Cada hash lleva una "sal" aleatoria, así que la misma contraseña da un hash distinto cada vez.
- **`getpass`.** Lee del teclado sin mostrar lo que escribes, como al poner la contraseña en un terminal.
- **El `$` en el `.env`.** Docker Compose cree que `$algo` es una variable y la sustituye. Entre comillas simples (`'...'`) el valor se toma tal cual. Por eso el hash va entre comillas simples.
- **Código de sesión y su huella.** Al entrar, el backend inventa un código aleatorio (`secrets.token_urlsafe`) y se lo da al navegador en la cookie. En la base de datos guarda solo su huella SHA-256. Es la misma idea que con la contraseña: quien vea la base de datos no puede usar las sesiones. Aquí vale SHA-256 (rápido) porque el código es largo y aleatorio, imposible de adivinar; para contraseñas, que las elegimos las personas, hace falta Argon2 (lento).
- **Atributos de la cookie.** `HttpOnly`: el JavaScript de la página no puede leerla. `SameSite=Lax`: otra web no puede usarla para hacer cambios en mi nombre. `Secure`: solo viaja por HTTPS. `Max-Age`: cuántos segundos dura (30 días = 2 592 000). `Path=/api`: solo se envía a la API.
- **Renovar la sesión.** Cada petición con sesión válida mueve la caducidad a "ahora + 30 días" y vuelve a enviar la cookie. Mientras use la app, nunca caduca.
- **Comparar en tiempo constante.** `hmac.compare_digest` tarda lo mismo aunque el usuario escrito se parezca mucho o poco al real. Además, la contraseña se comprueba siempre, aunque el usuario esté mal. Así nadie puede deducir nada midiendo cuánto tarda la respuesta.

### API

- **401 y 429.** `401 Unauthorized`: no has iniciado sesión o te has equivocado. `429 Too Many Requests`: demasiados intentos; la cabecera `Retry-After: 60` dice cuántos segundos esperar.
- **Dependencia como portero.** `requerir_sesion` se pone delante de las rutas de listas y tareas con `dependencies=[Depends(requerir_sesion)]`. FastAPI la ejecuta antes que la ruta; si lanza un error 401, la ruta ni se ejecuta.
- **Middleware.** Una pieza que procesa *todas* las peticiones antes de que lleguen a las rutas. `ProxyHeadersMiddleware` cambia la IP del "cliente" por la real que viene en `X-Forwarded-For`.
- **Proxy y `X-Forwarded-For`.** Como el backend solo recibe peticiones a través de Vite o Caddy, la IP que ve es la de ellos. Estos intermediarios (proxies) apuntan la IP original en la cabecera `X-Forwarded-For`. Solo hay que fiarse de ella si el backend no se puede alcanzar directamente desde fuera, como es nuestro caso.
- **Validar la configuración al arrancar.** `config.py` comprueba que el hash empieza por `$argon2`. Si se pegó mal, el backend no arranca y lo dice claramente, en vez de rechazar todas las contraseñas sin explicar por qué.

### Pruebas

- **Fixture `autouse`.** Se aplica sola a todas las pruebas. La usamos para poner un usuario y una contraseña de prueba en lugar de los del `.env`.
- **`parametrize`.** Ejecuta la misma prueba con varios datos (usuario mal, contraseña mal, vacíos), y cada caso sale como una prueba aparte.
- **"Viajar en el tiempo" en las pruebas.** Para no esperar un minuto de verdad, la prueba cambia las fechas en la base de datos (`momento - interval '61 seconds'`).

## Fase 2B — Inicio de sesión (frontend)

- **Decidir qué pantalla se ve.** `App.tsx` pregunta al backend "¿tengo sesión?" (`GET /api/session`). Con la respuesta elige: pantalla de inicio de sesión o app. Es un simple `if` que devuelve un componente u otro.
- **Un 401 que no es un error.** En `useSesion`, un 401 solo significa "todavía no has entrado", así que se convierte en `null` en lugar de tratarlo como fallo. En cualquier otra dirección, un 401 significa "tu sesión ha caducado".
- **Avisar desde fuera de React.** `cliente.ts` no es un componente, pero necesita avisar a la app cuando llega un 401. `App.tsx` le deja registrada una función (`alCaducarSesion`) y `cliente.ts` la llama. Es como dejarle tu teléfono a alguien: "si pasa algo, llámame".
- **`useEffect` con limpieza.** El efecto que registra esa función devuelve otra función que quita el registro. React la ejecuta cuando el componente desaparece, para no dejar avisos apuntando a algo que ya no existe.
- **Olvidar los datos al salir.** Al cerrar sesión o al caducar, se borran de la caché de TanStack Query las listas y las tareas (`removeQueries`). Así no quedan datos privados en memoria y, al volver a entrar, se piden de nuevo.
- **Atributos para los gestores de contraseñas.** `autoComplete="username"` y `"current-password"` le dicen al navegador qué es cada campo, para que pueda rellenarlos o guardar la contraseña. `type="password"` oculta lo que se escribe.
- **`role="alert"` y `role="status"`.** Indican qué tipo de mensaje es: un error importante o un aviso informativo. Los lectores de pantalla los leen en voz alta, y en las pruebas sirven para encontrarlos (`findByRole("alert")`).
- **Backend falso con memoria.** En `App.test.tsx`, el fetch falso recuerda si hay sesión (`estado.conSesion`). Así una prueba puede "hacer caducar" la sesión a mitad de camino y comprobar qué hace la app.
- **Ayudas de prueba compartidas.** `backendFalso`, `respuestaJson` y `llamadas` estaban dentro de `Columna.test.tsx`. Ahora están en `pruebas/backendFalso.ts` para que las usen todas las pruebas sin repetir código.

## Fase 3A — Detalles de la tarea (backend)

### Base de datos

- **Añadir columnas a una tabla que ya tiene datos.** La migración `0003_detalles_tarea.py` usa `op.add_column`. Las tareas que ya existían necesitan un valor en las columnas nuevas: o la columna admite "vacío" (`NULL`, como `fecha`), o lleva un **`server_default`** (como `descripcion = ''` y `favorita = false`) que PostgreSQL pone en las filas viejas. Sin eso, la migración fallaría.
- **`default` y `server_default`.** `default` lo pone Python al crear una tarea nueva; `server_default` lo pone PostgreSQL, y es el que sirve para las filas que ya existían.
- **Fecha y hora "de reloj".** `date` (`2026-11-27`) y `time` (`18:00`) son tipos sin zona horaria: se guardan tal cual las escribo. Es distinto de `completada_en`, que es un **instante** (`DateTime` con zona): un momento exacto en el tiempo, igual en todo el mundo.

### API

- **PATCH parcial: "no lo envío" frente a "lo envío vacío".** `{"favorita": true}` no debe borrar la fecha, pero `{"fecha": null}` sí debe quitarla. Pydantic distingue los dos casos: `model_fields_set` dice qué campos llegaron de verdad, y `model_dump(exclude_unset=True)` devuelve solo esos. La ruta se los pasa al servicio como un diccionario `cambios`.
- **Validadores de Pydantic.** `@field_validator` revisa *un* campo (quitar los segundos a la hora). `@model_validator` revisa *varios* a la vez (que solo la fecha y la hora puedan ser `null`).
- **Reglas que dependen de lo guardado van en el servicio.** "Hora sin fecha" no se puede comprobar solo con lo que llega: `{"hora": "10:00"}` vale si la tarea ya tiene fecha. Por eso lo comprueba el servicio, que sí ve la tarea.
- **Excepción propia → código de respuesta.** El servicio lanza `DatosNoValidos` y `main.py` la convierte en un **422**, igual que `NoEncontrada` se convierte en 404. Así el servicio no sabe nada de HTTP.
- **Comprobar antes de cambiar.** El servicio revisa primero todas las reglas y solo después toca la tarea. Si algo no vale, la tarea queda exactamente como estaba.
- **Idempotencia.** Repetir la misma petición da el mismo resultado: marcar favorita dos veces no cambia `favorita_en`. Importa porque Favoritas (fase 9) se ordena por ese momento.

### Pruebas

- **Fixture que usa otras fixtures.** `tarea` pide `crear_lista` y `crear_tarea` y devuelve una tarea lista para usar. Las pruebas solo escriben `def test_...(cliente, tarea)`.
- **`**cambios` en la ayuda `cambiar`.** `cambiar(cliente, id, fecha=None)` envía exactamente `{"fecha": null}`: así cada prueba envía solo los campos que quiere probar.

## Fase 3B — Tarea desplegable, favorita y Completadas

### Editar y guardar solo

- **Estado local mientras se edita.** `DetalleTarea` guarda lo que escribes en su propio `useState`, no en la caché. Si mientras escribes llegan datos nuevos del servidor, no te cambian el texto a mitad de frase. La caché sirve para *mostrar*; el estado local, para *editar*.
- **Guardar al dejar de escribir ("debounce").** Cada tecla cambia el texto, y el `useEffect` programa un `setTimeout` de 1 segundo. Su función de limpieza (`clearTimeout`) cancela el temporizador anterior. Solo el último se cumple: un único envío con el texto completo, no uno por tecla. Además se guarda al salir del campo (`onBlur`).
- **`useRef`: una memoria que no redibuja.** `enviado` recuerda lo último que se mandó al servidor, para no enviar dos veces lo mismo. Con `useState` la pantalla se redibujaría sin necesidad cada vez que cambiara.
- **Recuperar el título.** Al salir del campo con el título vacío, se vuelve a poner el último título bueno y no se envía nada.
- **Una mutación para cada sitio.** `DetalleTarea` llama a su propio `useCambiarTarea`. Así su "Guardando…" y su "Cambios guardados" (`isPending`, `isSuccess`) solo hablan de lo que se escribe ahí, no de la casilla o la estrella.
- **Un solo hook para todos los cambios.** `useCompletarTarea` se ha convertido en `useCambiarTarea`, que sirve para completar, marcar favorita, título y descripción. `aplicarCambios` repite en pequeño las reglas del backend (por ejemplo, rellenar `favorita_en`) para pintar el cambio al instante.

### Componentes y pantalla

- **`children`.** `Completadas` recibe las filas "de dentro" como `children`, igual que una etiqueta HTML envuelve su contenido. Solo decide *si* se ven (plegada o abierta), no *cómo* son.
- **Estado que vive en el padre.** Qué tarea está desplegada lo recuerda la `Columna` (`abierta`), no cada fila. Por eso abrir una pliega la anterior: solo hay un valor.
- **Plurales con i18next.** Con `t("listas.pendientes", { count })`, i18next elige `pendientes_one` ("1 pendiente") o `pendientes_other` ("2 pendientes") según el número.
- **`aria-expanded` y `aria-pressed`.** Dicen a los lectores de pantalla si una sección está abierta o si un botón de dos estados (la estrella) está activado. El CSS también los usa: `[aria-pressed="true"]` pinta la estrella de color.
- **Clases modificadoras.** `tarea--favorita`, `tarea--hecha` y `tarea--abierta` se añaden según el estado de la tarea, y `estilos.css` decide los colores. El código dice *qué es* la tarea; el CSS, *cómo se ve*.

### Pruebas

- **Relojes de mentira.** `vi.useFakeTimers()` congela el tiempo y `vi.advanceTimersByTime(1000)` lo hace avanzar un segundo al momento. Así se prueba el "espera 1 segundo y guarda" sin esperar de verdad, y se comprueba que antes de ese segundo no se ha enviado nada.
- **Backend falso con memoria.** `backendConTareas` aplica los `PATCH` a su lista de tareas. Cuando la columna vuelve a pedirlas, recibe el resultado del cambio, como con el servidor de verdad.
- **Ayudas compartidas.** `tareaDePrueba("Título", { favorita: true })` crea una tarea completa cambiando solo lo que importa, y `pintarConProveedores` pinta con la caché y los avisos. Antes cada archivo de pruebas repetía eso.

## Fase 3C — Fechas

### Fechas "de reloj" y zonas horarias

- **Lo único que depende de la zona horaria es "hoy".** La tarea guarda un día de reloj (`2026-11-27`), igual en todo el mundo. Lo que cambia según dónde estés es qué día es hoy: las 23:30 UTC del 3 de noviembre ya son el 4 en Madrid. `hoyEn(zona)` lo calcula, y todo lo demás (Hoy, Mañana, vencida) se deduce comparando días.
- **Funciones puras.** `textoFecha(fecha, hora, hoy)` y `estaVencida(tarea, hoy)` no miran el reloj: reciben `hoy`. Con los mismos datos dan siempre el mismo resultado, y por eso se prueban fácil con cualquier fecha.
- **Contar días en UTC.** Para saber cuántos días hay entre dos fechas, las dos se ponen a las 00:00 UTC y se restan. En UTC no hay cambio de hora, así que cada día dura exactamente 24 horas y la cuenta no falla en marzo ni en octubre.
- **Comparar días como texto.** `"2026-11-21" < "2026-11-22"` funciona porque el formato AAAA-MM-DD ordena igual como texto que como fecha.
- **`Intl.DateTimeFormat`.** Viene con el navegador y sabe escribir fechas en cada idioma: `{ weekday: "long" }` da "viernes", y `{ weekday: "short", day: "numeric", month: "short" }` da "lun, 3 nov". En la fase 12, al cambiar el idioma a inglés, saldrá "Mon, Nov 3" sin tocar nada más.
- **Un solo punto que cambiar.** `zonaHoraria()` devuelve de momento la zona del navegador. En la fase 12 solo habrá que cambiar esa función para que use la de Ajustes.

### Campos de fecha y hora

- **`<input type="date">` y `<input type="time">`.** El navegador pone su propio calendario y reloj para elegir, sin librerías. El valor es texto: `"2026-11-27"` y `"18:00"`.
- **Guardar al momento o con pausa.** El título se escribe letra a letra, así que espera a que pares. La fecha se elige de una vez, así que se envía en cuanto cambia.
- **Un campo a medio escribir vale `""`.** Mientras tecleas una fecha incompleta, el campo dice "vacío". Eso no significa "quitar la fecha", así que se ignora. Para quitarla está el botón **Quitar fecha**.
- **Un color semitransparente se mezcla con lo de debajo.** `rgb(220 60 50 / 0.12)` sobre blanco daba un melocotón muy pálido que, en pantalla, se confundía con el amarillo de favorita. Ahora es un rojo neutro (verde y azul iguales) y algo más intenso: `rgb(220 30 30 / 0.16)`. Lección: el color de verdad se comprueba mirándolo en la pantalla, no leyendo el código.
- **El orden del CSS decide.** Las reglas de `.tarea--vencida` van después de las de `.tarea--favorita`. Si una tarea tiene las dos clases, gana la última: fondo rojo, con la estrella todavía a la vista.

### Pruebas

- **`it.each`.** Una sola prueba con una tabla de casos: cada fila (fecha, hora, texto esperado) sale como una prueba aparte. Es casi una copia de la tabla del spec.
- **Fijar la fecha sin parar los relojes.** `vi.useFakeTimers({ toFake: ["Date"] })` y `vi.setSystemTime(...)` hacen que `new Date()` sea siempre el 22 de noviembre, mientras los temporizadores siguen funcionando de verdad. `preparar.ts` devuelve el reloj real después de cada prueba.
- **`fireEvent.change`.** Para un campo de fecha se simula "el valor ha cambiado" de una vez, como al elegir un día en el calendario. Escribir tecla a tecla no tiene sentido en este tipo de campo.

## Fase 4A — Empaquetado para producción

### Desarrollo y producción

- **Dos formas de arrancar la misma app.** En desarrollo (`compose.yml`) se busca comodidad: tu código se comparte con los contenedores y todo se reinicia al guardar. En producción (`compose.prod.yml`) se busca que sea estable y segura. El código va **copiado dentro** de las imágenes, no hay recarga y todo vuelve a arrancar solo (`restart: unless-stopped`) si se cae o se reinicia el servidor.
- **Nombre de proyecto (`name:`).** Docker Compose agrupa contenedores y volúmenes por proyecto. Desarrollo se llama `proyectoprivatetasks` y producción `privatetasks`, así que sus bases de datos son volúmenes distintos y nunca se mezclan, aunque los dos estén arrancados en el mismo ordenador.
- **Variables obligatorias.** `${DOMINIO:?mensaje}` hace que Docker Compose se pare con ese mensaje si falta la variable, en vez de arrancar algo roto.
- **Elegir el archivo de Compose.** Sin decir nada, Docker Compose usa `compose.yml` (desarrollo). Con `-f compose.prod.yml` usa el de producción, y `COMPOSE_FILE` en el `.env` hace lo mismo sin tener que escribirlo en cada comando.

### Build en dos etapas

- **"Multi-stage build".** El `Dockerfile.prod` tiene dos `FROM`. La primera etapa (con Node) compila React y genera `dist/`. La segunda empieza limpia desde Caddy y solo copia `dist/` (`COPY --from=compilar`). Node, `node_modules` y el código fuente no llegan a la imagen final: es más pequeña y tiene menos cosas que puedan fallar o atacarse.
- **`npm ci` en vez de `npm install`.** Instala exactamente lo que dice `package-lock.json` y nunca lo cambia. Así lo que se compila en el servidor es lo mismo que probaste.
- **El contexto de construcción.** Es la carpeta que Docker puede ver al construir. La imagen de Caddy necesita `frontend/` y el `Caddyfile`, así que se construye desde la raíz. El `.dockerignore` de la raíz funciona como una lista blanca: primero lo excluye todo (`*`) y luego deja pasar solo lo necesario (`!frontend`). Así el `.env` nunca se cuela en una imagen.

### Caddy, la puerta

- **Proxy inverso.** Caddy recibe todas las peticiones y decide a dónde van: `/api/*` al backend y lo demás a los archivos del frontend. El navegador solo ve una dirección.
- **`try_files {path} /index.html`.** React decide la pantalla según la dirección (`/calendario`), pero ese archivo no existe en el disco. Si el archivo no existe, Caddy entrega `index.html` y React hace el resto.
- **HTTPS automático.** Si en `DOMINIO` pones un nombre (`tareas.tudominio.com`), Caddy pide el certificado a Let's Encrypt, lo renueva y redirige de HTTP a HTTPS. Con `localhost` se fabrica un certificado propio, y por eso el navegador avisa. Con `:80` no pone HTTPS: sirve para las pruebas.
- **Caché en el navegador.** Los archivos de `/assets` llevan una huella en el nombre (`index-C-sZSf6l.js`): si cambian, cambia el nombre. Por eso se pueden guardar "para siempre" (`immutable`). `index.html` se revisa siempre (`no-cache`), y así, tras una actualización, el navegador ve los nombres nuevos.
- **Cabeceras de seguridad.** `X-Frame-Options DENY` impide que otra web meta la app en un marco para engañarte con clics. `nosniff` impide que el navegador trate un archivo como si fuera de otro tipo. `Referrer-Policy` evita enviar la dirección de la app a webs externas.

### La IP real detrás de Caddy

- **El problema.** El camino es navegador → Caddy → backend. El backend necesita la IP del navegador para el bloqueo por demasiados intentos, pero quien se conecta a él es Caddy. Una puerta apunta la IP original en la cabecera `X-Forwarded-For`, pero el navegador también puede escribir esa cabecera e inventarse una IP.
- **La solución.** Caddy no se fía de lo que diga el navegador: sustituye la cabecera por la IP de quien se ha conectado a él (`{client_ip}`). Al backend le llega una sola IP, la de verdad.

## Fase 4B — Copias de seguridad y guía del servidor

### Copias con PostgreSQL

- **`pg_dump` y `pg_restore`.** `pg_dump` guarda toda la base de datos (tablas y datos) en un archivo, y `pg_restore` la reconstruye a partir de él. Con `--format=custom`, el archivo va comprimido: nuestra base de datos de prueba ocupa 12 KB.
- **La misma versión que el servidor.** El contenedor de copias parte de `postgres:17-alpine`, igual que la base de datos. Un `pg_dump` más antiguo que el servidor se niega a hacer la copia.
- **Variables `PG...`.** `pg_dump` y `pg_restore` leen solos `PGHOST`, `PGUSER`, `PGPASSWORD` y `PGDATABASE`. Por eso los comandos no llevan la contraseña escrita.
- **Recuperar "todo o nada".** `--single-transaction` hace toda la recuperación en una transacción: si algo falla, la base de datos queda como estaba. `--clean --if-exists` borra antes las tablas actuales, para que queden exactamente como en la copia.
- **Escribir con otro nombre y renombrar.** La copia se escribe como `.parcial` y se renombra al terminar. Si se corta a mitad, nunca queda un archivo a medias que parezca una copia buena.
- **No borrar si falla.** `set -e` detiene el script en el primer error. Si `pg_dump` falla, no se llega a borrar ninguna copia antigua: no te quedas sin copias por un fallo repetido.

### Tareas programadas con cron

- **Formato cron.** `0 4 * * *` significa: minuto 0, hora 4, cualquier día del mes, cualquier mes y cualquier día de la semana. Es decir, cada día a las 4:00.
- **`crond` dentro del contenedor.** En vez del cron del servidor, el propio contenedor de copias lleva su "reloj". Así no hay que configurar nada fuera de Docker.
- **Trampa: cron no pasa las variables de entorno.** Las tareas que lanza `crond` no ven `PGHOST`, `PGPASSWORD`... del contenedor. Al arrancar, `arrancar.sh` las guarda en `/etc/copias.env`, un archivo que solo lee root, y `copia` lo carga. Se comprobó con un horario temporal "cada minuto".
- **`TZ`.** La zona horaria del contenedor decide qué son "las 4:00". Sin ella serían las 4:00 UTC (las 5:00 en Madrid en invierno).
- **`find -mtime +13 -delete`.** Borra los archivos con 14 días cumplidos o más. Se probó con copias falsas de fechas antiguas (`touch -d`): la de hace 21 días se borró y la de hace 12 se conservó.
- **`ENTRYPOINT`.** Es lo que ejecuta el contenedor al arrancar. La imagen de postgres arrancaría una base de datos, y la sustituimos por nuestro `arrancar`. `exec crond -f` deja a crond como proceso principal y en primer plano: si terminara, el contenedor se pararía.

### Saltos de línea y otros detalles

- **LF y CRLF.** Linux termina las líneas con LF y Windows con CRLF. Un script `.sh` con CRLF falla dentro del contenedor con errores raros. `.gitattributes` (`*.sh text eol=lf`) obliga a git a dejarlos siempre en LF, también en Windows.
- **`docker compose cp`.** Copia archivos entre un contenedor y el servidor, en los dos sentidos. Junto con `scp` (copiar por SSH), sirve para bajar las copias a tu ordenador o subirlas.
- **Clave de despliegue.** Es una llave SSH que GitHub asocia a un solo repositorio y solo para leer. Si alguien se la robara al servidor, no podría tocar tu código ni ver tus otros repositorios.
- **Registro DNS A.** Es la entrada que dice "este nombre (tareas.tudominio.com) está en esta IP". Cambiarlo es como se muda la app a otro servidor sin cambiar de dirección.

## Fase 4C — Instalación en el servidor

### Desplegar

- **Desplegar.** Es llevar una versión de la app al servidor y ponerla en marcha: descargar el código de GitHub, construir las imágenes y arrancar los contenedores. Por eso solo llega lo que está en un commit y con `git push` hecho.
- **Las variables no viajan con el código.** El `.env` no está en GitHub, así que cada servidor tiene el suyo.
- **Fallar pronto y claro.** Como las variables no llegaban, `${DOMINIO:?...}` paró el arranque con un mensaje que decía qué faltaba, antes de crear la base de datos con una contraseña vacía.
- **La contraseña de PostgreSQL se fija una vez.** `POSTGRES_PASSWORD` solo se usa cuando el volumen está vacío. Cambiar la variable después no cambia la contraseña de la base de datos.
- **Dos contraseñas distintas.** `POSTGRES_PASSWORD` la usa el backend para entrar en la base de datos. El hash es de la contraseña con la que entro yo en la app.

### Comprobar que está bien de verdad

- **Una copia no vale hasta que se recupera.** Se hizo una copia en el VPS, se eliminó una tarea, se recuperó la copia y la tarea volvió.
- **Probar con datos móviles.** Con el wifi de casa, el móvil y el ordenador salen a internet con la misma IP. Para probar el bloqueo por IP hacen falta dos IP distintas.
- **Probar en una ventana de incógnito.** El bloqueo solo afecta a iniciar sesión. Con una sesión ya abierta no se notaría, y la prueba no diría nada.
- **Leer el error completo.** Cada error señalaba un paso distinto: acceso al repositorio, archivo no encontrado y variables vacías. Si el error cambia, es que se ha avanzado.

## Fase 5A — Subtareas (backend)

### Base de datos

- **Una tabla que apunta a sí misma.** Una subtarea es una fila normal de `tareas` con un campo más, `tarea_padre_id`, que guarda el `id` de otra fila de la **misma** tabla. Si está vacío, es una tarea principal. Así una subtarea "funciona como una tarea" (spec) sin repetir columnas ni tablas.
- **Clave foránea.** `tareas_tarea_padre_id_fkey` hace que PostgreSQL no deje guardar un `tarea_padre_id` que no exista. Es una segunda red de seguridad, además de las comprobaciones del servicio.
- **Columna nueva que admite vacío.** Como `tarea_padre_id` puede ser `NULL`, las tareas que ya había se quedan como tareas principales sin necesidad de `server_default`.
- **`downgrade` en orden inverso.** Se quita primero el índice, luego la clave foránea y por último la columna: lo contrario de cómo se crearon. Las pruebas lo comprueban solas, porque al empezar deshacen todas las migraciones.

### Reglas

- **Lista plana, y el frontend agrupa.** `GET /api/lists/{id}/tasks` devuelve tareas y subtareas mezcladas, cada una con su `tarea_padre_id`. No hacen falta direcciones nuevas en la API.
- **Cambios en cascada.** Una sola petición puede cambiar varias filas: completar la tarea padre completa sus subtareas, y desmarcar una subtarea desmarca su tarea padre. Lo hace `_completar` en `servicios/tareas.py`.
- **Transacción.** Todos esos cambios se guardan con un único `commit`. O se guardan todos, o ninguno: nunca queda una tarea completada con subtareas pendientes a medias.
- **Una regla que se mantiene siempre.** "Una tarea completada tiene todas sus subtareas completadas". Por eso no se pueden añadir subtareas a una tarea completada (422), y desmarcar una subtarea devuelve su tarea padre a pendientes.
- **Posición relativa.** La posición de una subtarea solo se compara con la de sus hermanas. Las tareas nuevas usan `mínimo - 1` entre las tareas principales (salen las primeras); las subtareas nuevas, `máximo + 1` entre sus hermanas (salen las últimas).
- **Un mismo momento para lo que va junto.** Al completar o borrar una tarea con subtareas, todas reciben el mismo `completada_en` o `borrada_en`. Servirá para deshacerlo junto en la fase 6.

### Pruebas

- **Una prueba por fila del spec.** `test_subtareas.py` sigue la tabla de reglas del apartado 2: cada fila de subtareas tiene su prueba, con la frase del spec en el docstring.
- **Fixture con varias tareas.** `examen` crea una lista con "Examen" y tres subtareas, y devuelve sus `id` por título. Cada prueba empieza desde ahí.
- **Comprobar muchas tareas de un vistazo.** `hechas()` devuelve `{título: ¿completada?}`. Así una sola línea compara el estado de toda la lista con el que debería tener.

## Fase 5B — Subtareas (frontend)

### De lista plana a grupos

- **Lista plana frente a árbol.** El backend manda las tareas una detrás de otra, y cada subtarea dice de quién cuelga (`tarea_padre_id`). `agruparTareas` las convierte en **grupos**: una tarea con sus subtareas debajo. Se llama así porque, dibujado, parece un árbol con ramas.
- **Un `Map` para buscar rápido.** `new Map(tareas.map(t => [t.id, t]))` hace un "índice": dado un `id`, `porId.get(id)` devuelve la tarea al momento, sin recorrer toda la lista. Así se encuentra la tarea padre de cada subtarea.
- **Dónde va cada subtarea.** Si está pendiente, debajo de su tarea. Si está completada y su tarea padre también, agrupada dentro de ella. Si está completada y su tarea padre no, sola en Completadas con «de: …».
- **Contar lo que se ve.** El contador de la cabecera es el número de grupos pendientes, que solo tienen tareas principales. «Completadas (n)» es el número de grupos completados: las subtareas agrupadas no suman.
- **No perder datos raros.** Si llegara una subtarea sin su tarea padre, se muestra como una tarea más en vez de desaparecer de la pantalla.

### Pintar

- **`flatMap`.** Es como `map`, pero cada elemento puede dar varios resultados y todos quedan en la misma lista. Cada grupo da varias filas (la tarea y sus subtareas), y todas van seguidas en el mismo `<ul>`.
- **Filas hermanas con sangría.** Las subtareas no van dentro de la fila de su tarea padre, sino detrás, con la clase `tarea--subtarea` (un margen a la izquierda). Así cada fila sigue siendo independiente: su casilla, su estrella y su desplegable funcionan igual.
- **Especificidad del CSS.** `.completadas .columna__tareas .tarea` (tres clases) gana a `.tarea--subtarea` (una). Por eso, dentro de Completadas, la sangría necesita su propia regla con más clases.
- **Mostrar un campo solo cuando tiene sentido.** «Añadir subtarea» solo sale en una tarea principal pendiente. Así la pantalla no ofrece algo que el backend rechazaría.

### Reglas repetidas para el cambio optimista

- **`cambiarEnLista`.** Al marcar una tarea, la pantalla debe cambiar al instante, también en sus subtareas. Por eso el frontend repite en pequeño las reglas del backend sobre **toda la lista**, no solo sobre la tarea marcada. Cuando responde el servidor, la lista se vuelve a pedir y manda lo que diga él.
- **Evitar que dos archivos se importen el uno al otro.** `cambiarEnLista` usa `aplicarCambios`, así que vive con ella en `api/tareas.ts`. Si estuviera en `utilidades/subtareas.ts`, los dos archivos se importarían mutuamente (dependencia circular), y eso es fácil de liar.

### Pruebas

- **Comparar en texto.** `resumen(grupo)` convierte un grupo en `"Examen [Tema 1, Tema 2]"` o `"Tema 2 (de: Examen)"`. Comparar textos así se lee de un vistazo, y si falla se ve enseguida qué ha cambiado.
- **El backend falso usa las mismas reglas.** `backendConTareas` aplica los `PATCH` con `cambiarEnLista`. Al volver a pedir la lista, recibe lo que habría hecho el servidor de verdad.
- **El orden en pantalla.** `titulosVisibles()` lee los títulos en el orden en que aparecen. Con eso se comprueba que la subtarea sale debajo de su tarea y en qué sección.

## Fase 6A — Deshacer, mover y borrar listas (backend)

### Deshacer con versiones

- **Versión de una fila.** `actualizada_en` cambia cada vez que se guarda algo en esa fila, así que funciona como un número de versión. Si al deshacer la versión no es la que el frontend conoce, alguien ha cambiado la tarea entretanto.
- **Control de concurrencia optimista.** "Optimista" porque no se bloquea nada mientras tanto: se confía en que nadie toque la tarea y se **comprueba al final**. Si alguien la ha tocado, no se hace nada y se avisa. Lo contrario sería un bloqueo (pesimista): "nadie puede tocar esta tarea durante 5 segundos".
- **409 Conflicto.** El código HTTP para "tu petición choca con el estado actual". No es que los datos estén mal (eso sería un 422): es que llegan tarde.
- **El "ahora" de PostgreSQL.** `now()` devuelve el momento en que **empezó la transacción**, no el instante exacto de cada línea. Por eso todas las filas que cambian en un mismo `commit` reciben la misma `actualizada_en`, y se puede comprobar de golpe si alguna ha cambiado después.
- **Sin historial.** Para saber qué deshacer no hace falta una tabla de "acciones": lo que cambió junto comparte el mismo `completada_en` o `borrada_en`. Solo al mover el frontend tiene que decir de dónde venía la tarea, porque eso no queda guardado en ningún sitio.
- **Deshacer sin romper reglas.** A veces la tarea no ha cambiado, pero sí lo de alrededor: la lista se ha borrado, o la tarea padre se ha completado. Deshacer entonces rompería una regla del spec, y también se responde 409.

### API

- **`DELETE` con cuerpo.** Un `DELETE` puede responder 204 (sin nada) o 200 con lo borrado. Ahora responde 200, porque el frontend necesita la versión de lo borrado para poder deshacerlo.
- **Acciones que no son "cambiar un campo".** Mover y deshacer tienen sus propias reglas, así que no van dentro del `PATCH`: son `POST /api/tasks/{id}/move` y `POST /api/tasks/{id}/undo`. Es habitual usar `POST` en una dirección con un verbo para acciones así.
- **Unión discriminada (Pydantic).** El cuerpo de `/undo` tiene tres formas posibles. `Field(discriminator="accion")` le dice a Pydantic que mire `accion` para saber cuál es, y así exige los campos de esa forma: con `"mover"` hacen falta `lista_id`, `tarea_padre_id` y `posicion`; con `"completar"`, solo la versión.
- **`match` en Python.** `match datos: case DeshacerMover(): ...` elige qué hacer según la clase del objeto. Es una forma más clara de escribir una cadena de `if isinstance(...)`.
- **Nombres "privados".** Una función que empieza por `_` es, por convención, solo para usarla dentro de su archivo. Como `deshacer.py` necesitaba `_subtareas`, pasó a llamarse `listar_subtareas`.

### Pruebas

- **Probar también lo que no debe pasar.** Por cada "deshacer funciona" hay varios "no se deshace si...": cambió el título, se añadió una subtarea, se borró la tarea padre, se borró la lista, se deshace dos veces. En esos casos no solo se mira el 409: también se comprueba que **nada** ha cambiado.
- **Comparar todo menos la versión.** `sin_version()` quita `actualizada_en` para comprobar que, tras deshacer, cada tarea es exactamente igual que antes: lista, tarea padre, posición...

## Fase 6B — Deshacer, mover y menú de la tarea (frontend)

### Avisos con tiempo

- **Temporizador (`setTimeout`).** "Ejecuta esto dentro de 5000 ms". Devuelve un número con el que se puede cancelar (`clearTimeout`).
- **Limpieza de un `useEffect`.** La función que devuelve un efecto se ejecuta antes de volver a lanzarlo y al quitar el componente. Ahí se cancela el temporizador del aviso anterior: si llega un aviso nuevo, el viejo no puede cerrar el nuevo antes de tiempo.
- **Unión de tipos en TypeScript.** `Aviso` puede ser `{ tipo: "error", reintentar }`, `{ tipo: "deshacer", texto, deshacer }` o `{ tipo: "info", texto }`. Al comprobar `aviso.tipo === "deshacer"`, TypeScript ya sabe que existe `aviso.deshacer`. Es la misma idea que la unión discriminada de Pydantic en el backend.
- **`role="alert"` y `role="status"`.** Los dos hacen que un lector de pantalla lea el aviso. `alert` interrumpe (para errores); `status` espera a que termine lo que estaba leyendo.

### Deshacer en la pantalla

- **`onSuccess`.** Se ejecuta cuando el servidor ha dicho que sí. El aviso de Deshacer sale ahí, y no en `onMutate`, porque necesita la versión que manda el servidor en su respuesta.
- **No todo es optimista.** Completar o eliminar se pintan al instante porque casi nunca fallan. Deshacer espera la respuesta, porque el servidor puede negarse (409) y entonces no hay que cambiar nada.
- **Un error que no se reintenta.** Si el problema es la red (500), "Reintentar" tiene sentido. Si es un 409 ("ha cambiado"), reintentar daría lo mismo: por eso sale un aviso informativo sin botón.
- **Invalidar dos listas.** Mover cambia dos columnas. Al terminar se vuelven a pedir las dos, y cada columna se actualiza sola.

### El menú ⋮

- **`position: fixed`.** Coloca algo respecto a la ventana, no respecto a su contenedor. La columna tiene `overflow: hidden` (corta lo que se sale), así que un menú normal quedaría cortado en las últimas tareas. Con `fixed`, el sitio se calcula con `getBoundingClientRect()` del botón, y el menú se cierra al desplazar la pantalla para que no se quede flotando.
- **Escuchar en `document`.** Para saber si has pulsado *fuera* del menú, se escucha `pointerdown` en toda la página y se mira si el clic cayó dentro (`contains`). Al cerrarse, se deja de escuchar (otra vez la limpieza del efecto).
- **Fase de captura (`addEventListener(..., true)`).** El evento `scroll` de una columna no "sube" hasta la ventana. Escuchando en fase de captura, la ventana se entera igualmente.
- **Menú accesible.** `aria-haspopup` y `aria-expanded` en el botón; `role="menu"` y `role="menuitem"` en las opciones; las flechas mueven el foco, Escape cierra y devuelve el foco al botón. Así se usa igual de bien con teclado o con un lector de pantalla.
- **`useId`.** Crea un `id` único por cada menú, para enlazar el título "Mover a" con su grupo (`aria-labelledby`) aunque haya muchos menús en la página.

### Pruebas

- **Reloj falso.** `vi.useFakeTimers()` sustituye el reloj, y `vi.advanceTimersByTime(4999)` hace "pasar" el tiempo al instante. Así se comprueba que el aviso sigue a los 4,999 s y desaparece a los 5 s sin esperar de verdad.
- **`act()`.** Envuelve lo que hace cambiar el estado de React fuera de un clic (como un temporizador) para que la pantalla esté al día antes de comprobarla.
- **Probar el proveedor solo.** `Aviso.test.tsx` pinta el proveedor con unos botones de prueba, sin columnas ni backend: así cada prueba mira solo los avisos.
- **Backend falso con versiones.** `backendConTareas` da a cada cambio una versión ("v1", "v2"...) y recuerda cómo estaban las tareas antes. Así se comprueba que Deshacer envía la versión correcta y que la tarea vuelve.

## Fase 6C — Cambiar el nombre y borrar listas (frontend)

### Reutilizar sin copiar

- **Sacar lo común a un componente.** El menú de la lista se comporta igual que el de la tarea. En vez de copiar 100 líneas, `Menu.tsx` tiene la parte común (abrir, cerrar, teclado, posición) y recibe las opciones como `children`. `MenuTarea` y `MenuLista` solo dicen qué opciones tienen.
- **Delegación de eventos.** En vez de que cada opción cierre el menú, el menú escucha los clics de todas: el clic "sube" (burbujea) desde la opción hasta el menú, y ahí se mira si cayó en una opción (`closest('[role="menuitem"]')`).

### Ventana de confirmación

- **Ventana modal.** Tapa el resto de la pantalla y, mientras está abierta, solo se usa ella. `role="alertdialog"` y `aria-modal="true"` se lo dicen al lector de pantalla; `aria-labelledby` y `aria-describedby` le dicen cuál es su título y su texto.
- **Trampa de foco.** Con Tab, el foco pasa de un botón al otro sin salir de la ventana. Si saliera, podrías acabar usando la página de detrás sin verla.
- **Empezar por lo seguro.** El foco empieza en Cancelar: pulsar Intro sin mirar no borra nada.
- **Plurales de i18next.** `eliminarTexto_zero`, `_one` y `_other` dan "La lista está vacía", "su única tarea" o "sus 7 tareas" según `count`. `_zero` es opcional, y aquí se usa porque en español "sus 0 tareas" suena raro.

### Quién hace cada cosa

- **El que se queda, borra.** Al borrar una lista, su columna desaparece. Si la columna fuera la encargada del borrado, al desaparecer ella se perdería lo que hace falta para deshacerlo. Por eso el borrado lo hace `PantallaTareas`, que siempre está, y la columna solo avisa con `onEliminar`.
- **Editar en el sitio.** Cambiar el nombre convierte el título en un campo de texto con el nombre seleccionado: escribes encima, Intro o pulsar fuera guarda y Escape cancela. Un `useRef` (`terminado`) evita guardar dos veces cuando, al desaparecer el campo, el navegador avisa además de que ha perdido el foco.

### Pruebas

- **Probar la pantalla entera.** Para borrar y deshacer, la columna tiene que desaparecer y volver. Eso solo se ve probando `PantallaTareas`, con un backend falso que recuerda listas y tareas.
- **Escribir como una persona.** `userEvent.type()` hace primero un clic en el campo, y el clic quita la selección. Para comprobar que lo que escribes sustituye al nombre seleccionado, la prueba usa `userEvent.keyboard()`, que escribe sin hacer clic.
- **`toHaveAccessibleDescription`.** Comprueba el texto que un lector de pantalla leería como descripción de la ventana. Así la prueba mira también que `aria-describedby` está bien enlazado.

## Fase 7A — Ordenar (backend)

### Base de datos

- **Restricción CHECK.** `ck_listas_modo_orden` hace que PostgreSQL solo acepte `'manual'` o `'fecha'` en `modo_orden`. Es una segunda red de seguridad, como la clave foránea de las subtareas: Pydantic ya lo rechaza con un 422, pero si algún día otro programa escribiera en la tabla, tampoco podría guardar un valor raro.
- **`server_default` otra vez.** Las listas que ya había reciben `'manual'`, que es como se veían hasta ahora. Sin eso, la migración fallaría, porque la columna no admite vacío.
- **`alembic check`.** Compara los modelos con las tablas después de migrar. "No new upgrade operations detected" significa que el modelo y la migración dicen lo mismo.

### Reglas de orden

- **Funciones puras.** `ordenar_tareas` y `recolocar` (en `servicios/orden.py`) no hablan con la base de datos: reciben filas y deciden su orden. Por eso las pueden usar a la vez las tareas y las listas, sin que los archivos se importen el uno al otro.
- **Ordenar por varias cosas a la vez: una tupla como clave.** `clave_fecha` devuelve `(sin fecha?, fecha, sin hora?, hora, posición)`. Python compara las tuplas elemento a elemento: si empatan en el primero, mira el segundo, y así. Como `False` va antes que `True`, "sin fecha?" manda al final las tareas sin fecha, y "sin hora?" pone las de todo el día después de las que tienen hora.
- **Ordenación estable.** `sorted` no cambia el orden de los que empatan. Por eso, para ordenar las completadas por momento y, si empatan, por posición, se ordena dos veces: primero por posición y después por momento.
- **"Ponla detrás de esta" en vez de números.** Al arrastrar, el frontend envía `despues_de` (un `id`) y no una posición. El backend, que ve todas las hermanas, calcula los números. Así el frontend no tiene que saber cómo se numeran ni puede dejar dos tareas con el mismo número.
- **Renumerar solo lo que cambia.** Tras recolocar, las hermanas se numeran 0, 1, 2…, pero solo se escriben las filas cuyo número cambia. Las demás conservan su `actualizada_en`, y su aviso de Deshacer sigue funcionando.
- **`is_not_distinct_from`.** En SQL, `NULL = NULL` no da "verdadero". Para buscar "las tareas con la misma tarea padre", también cuando no tienen (`NULL`), hace falta `IS NOT DISTINCT FROM`, que trata dos vacíos como iguales.
- **Protocol.** `ConPosicion` dice "cualquier cosa que tenga `id` y `posicion`". Así `recolocar` acepta tareas y listas, y el editor sabe qué campos puede usar.

### API

- **Responder con lo que necesita quien pregunta.** `POST /api/tasks/{id}/reorder` responde con la **lista**, no con la tarea: lo que el frontend necesita para el aviso con Deshacer es la versión de la lista, que puede haber pasado a manual.
- **Un campo obligatorio que puede ser null.** `despues_de: uuid.UUID | None` sin valor por defecto obliga a enviarlo. `{"despues_de": null}` (la primera) es válido, pero `{}` da 422. Así un olvido no se confunde con "ponla la primera".
- **Ampliar una unión discriminada.** `POST /api/lists/{id}/undo` tenía una sola forma. Ahora tiene dos (`"eliminar"` y `"orden_manual"`), y por eso el frontend envía ya `accion: "eliminar"`. Se cambió en el mismo paso para que la app no se rompa entre commits.
- **Deshacer sin historial, otra vez.** La lista y las tareas renumeradas cambian en el mismo commit y comparten `actualizada_en`. Si después algo de la lista tiene una versión **posterior**, ha cambiado y se responde 409.

### Pruebas

- **`despues_de and abcd[despues_de]`.** En Python, `x and y` devuelve `x` si es "falso" (`None`) y, si no, `y`. Así una sola línea traduce `None` → `None` y `"C"` → el `id` de C.
- **Un `match` dentro de una prueba con `parametrize`.** `test_no_se_deshace_si_algo_ha_cambiado_despues` prueba cinco cambios distintos con el mismo cuerpo: cada caso hace su cambio y después todos comprueban lo mismo (409 y nada cambia).
- **Comprobar lo que NO cambia.** `test_solo_cambian_las_tareas_cuyo_sitio_cambia` mira que A y B conservan su versión tras mover D. Si un día se renumerara todo, esta prueba avisaría.

## Fase 7B — Arrastrar tareas y orden por fecha (frontend)

### dnd-kit

- **Una librería por piezas.** `<DndContext>` es la zona donde se arrastra: escucha y avisa al soltar (`onDragEnd`). `<SortableContext>` es un grupo de elementos que se reordenan entre sí. `useSortable()` convierte un elemento en arrastrable: devuelve dónde se ha movido (`transform`) y los escuchadores (`listeners`) que hay que ponerle.
- **Sensores.** Son las formas de empezar un arrastre. El ratón empieza al moverse 5 px, para que un clic siga siendo un clic. El dedo, con una pulsación larga, para no confundirlo con desplazar la pantalla. El teclado, con espacio o Intro.
- **Mover sin cambiar el DOM.** Mientras arrastras, nada cambia de sitio en la página: dnd-kit solo desplaza los elementos con `transform: translate(...)`. Al soltar, nosotros guardamos el nuevo orden y React pinta la lista ya ordenada.
- **Detección de colisiones.** Es cómo decide dnd-kit sobre qué fila está lo que arrastras. `closestCenter` elige la fila cuyo centro está más cerca. Le añadimos una regla para los empates (`masCercana`): con las flechas, una tarea alta podía quedar a la misma distancia de su sitio y del siguiente, y no avanzaba nunca.
- **Modificador.** Cambia el movimiento: `soloVertical` pone la `x` a 0 para que la tarea no se salga de la columna hacia los lados.
- **Desactivar como destino.** `disabled: { droppable: true }` hace que una fila no cuente como sitio donde soltar. Mientras arrastras una subtarea, todo lo que no es su hermana se desactiva, y por eso no puede salir de su tarea.
- **`data` en useSortable.** Cada fila guarda de quién cuelga (`padre`). Las demás lo leen en `active.data.current` para saber si son hermanas de lo que se arrastra.

### Estructura y accesibilidad

- **Agrupar en el DOM lo que se mueve junto.** Antes, las subtareas eran filas sueltas detrás de su tarea. Para que viajen con ella al arrastrar, ahora cada tarea es un `<li>` que contiene una `<ul>` con sus subtareas. Además es más correcto para un lector de pantalla: las subtareas quedan *dentro* de su tarea.
- **Repartir los escuchadores.** `useSortable` da los de ratón, dedo y teclado juntos. Los de ratón y dedo van a la fila entera; el de teclado (`onKeyDown`), solo al asa ⠿. Si fuera a la fila, pulsar Intro en el título empezaría un arrastre en vez de abrir la tarea.
- **Algo que solo aparece cuando hace falta.** El asa tiene `opacity: 0` y se ve con `:hover` (ratón encima) o `:focus-visible` (llegas con el tabulador). Sigue existiendo para el lector de pantalla y para el teclado, aunque no se vea.
- **Anuncios.** dnd-kit añade a la página una zona oculta (`role="status"`, `aria-live`) donde escribe lo que pasa: «Has cogido…», «… está sobre …». El lector de pantalla lo lee en voz alta. Los textos están en `es.json`.
- **`menuitemradio` y `aria-checked`.** En el menú ⇅, «Mi orden» y «Fecha» son opciones de las que se elige una. El lector de pantalla dice cuál está marcada, y la pantalla pone ✓.

### Datos

- **Un archivo para lo que toca dos cachés.** `useReordenarTarea` cambia las tareas y, si la lista estaba por fecha, también la lista. Si estuviera en `tareas.ts` o en `listas.ts`, esos dos archivos se importarían el uno al otro. Por eso va en `api/orden.ts`, que importa a los dos.
- **Funciones puras para lo difícil.** `reordenar()` y `aplicarOrden()` no saben nada de la pantalla: reciben ids y devuelven el nuevo orden. Se prueban con una tabla de casos, y se reutilizarán para las columnas en la 7C.
- **El modo vive en la lista.** La columna lee `lista.modo_orden` de la caché de las listas. Al elegir «Fecha», el cambio optimista cambia esa caché y la columna se reordena sola, sin volver a pedir las tareas.
- **Un tipo genérico (`<T extends {...}>`).** `aplicarOrden` sirve para cualquier cosa con `id` y `posicion`: tareas ahora y listas en la 7C. TypeScript comprueba que lo que le pasas tiene esos dos campos.

### Pruebas

- **Inventar medidas.** jsdom no calcula dónde está cada cosa: todo mide 0. `simularTamanos()` (`pruebas/arrastre.ts`) sustituye `getBoundingClientRect` con `vi.spyOn` para que cada fila mida 40 px y vaya debajo de la anterior. Con eso, dnd-kit puede calcular hacia dónde va cada flecha. `vi.restoreAllMocks()` lo deshace al terminar cada prueba.
- **Arrastrar con el teclado en una prueba.** Foco en el asa, `[Space]`, flechas y `[Space]`, igual que una persona. Así se prueba el arrastre de verdad, de principio a fin, y no solo lo que pasa al soltar.
- **Dos elementos con el mismo rol.** La zona de anuncios de dnd-kit también tiene `role="status"`, igual que nuestro aviso. `findByRole("status")` ya no sabía cuál elegir, y por eso `buscarAviso()` (`pruebas/avisos.ts`) se queda con el que tiene la clase `aviso`.
- **Cambiar las pruebas cuando cambia la estructura, no lo que se comprueba.** `closest("li")` buscaba la fila de una tarea; ahora la fila es `.tarea`. Lo que se comprueba (que la fila tiene la clase `tarea--favorita`) es lo mismo.

## Fase 7C — Arrastrar columnas (frontend)

- **Una zona de arrastre dentro de otra.** `PantallaTareas` tiene un `<DndContext>` para las columnas, y cada columna tiene dentro otro para sus tareas. Cada `useSortable` pertenece a la zona más cercana *por encima* de él en el árbol de componentes. Por eso el `useSortable` de la columna, que se llama en el cuerpo de `Columna`, es de la zona de las columnas: la zona de las tareas la pinta la propia columna más abajo y todavía no la "rodea".
- **El mismo patrón, reutilizado.** Las columnas usan lo mismo que las tareas: `reordenar()` y `aplicarOrden()` (funciones puras), `useControlesArrastre` (asa ⠿ para el teclado; la cabecera para el ratón y el dedo) y los mismos sensores. Solo cambian la dirección (`soloHorizontal`, `horizontalListSortingStrategy`) y el texto del asa. Ese era el objetivo de sacar lo común a `utilidades/arrastre.tsx` en la 7B.
- **Pasar o no pasar los escuchadores.** Mientras cambias el nombre, la cabecera no recibe los escuchadores de arrastre (`{...(renombrando ? {} : propsFila)}`) y no se pinta el asa. Además, `useSortable({ disabled: renombrando })` la saca del arrastre. Así, seleccionar texto en el campo con el ratón no mueve la columna.
- **Ordenar la caché después del cambio optimista.** La caché de las listas va de izquierda a derecha. `aplicarOrden` cambia las posiciones, pero no el orden del array, así que después se ordena con `.sort((a, b) => a.posicion - b.posicion)`.
- **Medidas inventadas en horizontal.** `simularTamanos()` da a cada `.columna` 300 px de ancho, una a la derecha de otra. Con eso, las flechas izquierda y derecha funcionan en las pruebas igual que arriba y abajo con las tareas.

## Fase 8A — Icono, color y visible (backend)

### Base de datos

- **Una migración que también cambia datos.** Además de añadir columnas, la 0006 recorre las listas que ya había y les da un color distinto a cada una, de izquierda a derecha. Para eso usa `op.get_bind()`, la conexión con la que Alembic está migrando, y SQL escrito a mano (`sa.text`).
- **Una migración no importa el código de la app.** La paleta va copiada dentro de la migración, en vez de importarla de `servicios/paleta.py`. Si un día cambia la paleta, una migración antigua tiene que seguir haciendo exactamente lo que hizo cuando se escribió.
- **Probar una migración con datos.** La prueba vuelve atrás con `command.downgrade(…, "0005")`, crea listas como las tenías antes de la fase 8 y aplica la migración con `command.upgrade(…, "head")`. El `upgrade` va en un `finally`: pase lo que pase, la base de datos de pruebas vuelve a estar al día para las demás pruebas.
- **Sin restricción CHECK esta vez.** El modo de orden sí la tiene, porque sus dos valores no van a cambiar. La paleta y los iconos sí pueden cambiar: con una CHECK, cada cambio pediría una migración. Lo comprueba Pydantic (422), y el frontend pinta el icono o el color por defecto si no conoce alguno.

### Columnas calculadas

- **`column_property`.** `Lista.pendientes` parece un campo más, pero no es una columna de la tabla: SQLAlchemy lo convierte en una subconsulta (`SELECT count(*) FROM tareas WHERE …`) dentro del `SELECT` de las listas. Así llegan todas las listas con su contador en **una sola consulta**, en vez de una consulta más por cada lista (el llamado problema "N+1").
- **`correlate_except(Tarea)`.** Le dice a la subconsulta que la tabla `listas` es la de la consulta de fuera: "cuenta las tareas de ESTA lista".
- **`deferred` y `undefer`.** Una columna `deferred` no se calcula cada vez que se carga una lista (las tareas cargan su lista a menudo), sino solo cuando se usa. `listar_listas` pide `undefer(Lista.pendientes)` para que venga ya en la consulta de las listas.

### Esquemas y reglas

- **`Literal` como lista de valores permitidos.** `ColorLista = Literal["azul", "morado", …]` sirve para dos cosas: Pydantic rechaza cualquier otro color con un 422, y `get_args(ColorLista)` da la tupla `COLORES` para el resto del código. Una sola fuente de verdad.
- **Comprobar la forma con una expresión regular.** `^[a-z0-9]+(-[a-z0-9]+)*$` acepta `list-checks` o `graduation-cap`, y rechaza `""`, `Casa grande` o `house-`. El backend no conoce el catálogo de iconos, pero sí sabe cómo es un nombre de icono.
- **Modo estricto.** Sin `strict=True`, Pydantic convierte `"yes"`, `"true"` o `1` en `True`. Para `visible` solo se aceptan `true` y `false`, y lo demás da un error claro.
- **`min` con `key`.** `siguiente_color` es una sola línea: `min(COLORES, key=lambda color: cuantas[color])`. Elige el color con menos listas; si empatan, `min` se queda con el primero, que es el de la paleta. Con eso salen las dos reglas: primero los colores libres (0 listas) y, si no queda ninguno, el menos usado.
- **`Counter`.** Cuenta cuántas veces aparece cada valor. Si preguntas por uno que no está, devuelve 0 en vez de dar un error.
- **`setattr` con lo que deja pasar el esquema.** `cambiar_lista` ya no tiene un `if` por campo: copia en la lista lo que venga en `cambios`. Es seguro porque `ListaCambiar` solo deja pasar campos conocidos y ya comprobados.

### Pruebas

- **Sacar lo común a un fixture.** La configuración de Alembic pasó a ser un fixture (`alembic_config`) en `conftest.py`, para que la usen la preparación de la base de datos y la prueba de la migración.
- **Una tabla de casos para lo que se rechaza.** `test_valores_no_validos_no_cambian_la_lista` prueba once valores no válidos con el mismo cuerpo: siempre 422, y la lista sigue como estaba.

## Fase 8B — Panel izquierdo, iconos y colores (frontend)

### Iconos

- **Importar solo lo que se usa ("tree shaking").** Lucide tiene más de 1.600 iconos, pero `import { House } from "lucide-react"` solo mete `House` en la app. Al compilar, Vite deja fuera todo lo que no se importa. Por eso el catálogo importa cada icono por su nombre.
- **Un catálogo como datos.** `utilidades/iconos.ts` es casi solo una tabla: `[nombre, componente, palabras]`. Añadir un icono es añadir una fila. Las funciones (`buscarIconos`, `iconoDe`) trabajan sobre esa tabla.
- **Buscar sin tildes.** `normalize("NFD")` separa cada letra de su tilde ("á" → "a" + "´"), y `replace(/\p{Diacritic}/gu, "")` quita las tildes sueltas. Así "arbol" encuentra "árboles".
- **Comprobar que dos cosas coinciden.** Si en el catálogo escribiera `building2` en vez de `building-2`, el servidor guardaría un nombre que Lucide no conoce. La prueba pinta cada icono y mira que su clase sea `lucide-<nombre>`: Lucide la pone con su nombre de verdad.
- **Renombrar al importar.** `Map` e `Infinity` ya existen en JavaScript. `import { Map as Mapa }` evita taparlos.
- **Elegir la versión de una librería.** Lucide publica casi cada día. Se instaló la 1.72.0, de hace casi tres semanas, con versión exacta (`--save-exact`): si una versión saliera con un problema, en ese tiempo ya se habría descubierto.

### Colores

- **Guardar el nombre, pintar con variables CSS.** La lista dice `"azul"`; `estiloColor()` lo convierte en `color: var(--lista-azul)` y `background-color: var(--lista-azul-fondo)`. Los tonos solo están en `estilos.css`, dentro de `:root`. Para el tema oscuro bastará con cambiar esas variables.
- **`currentColor`.** Es "el color del texto de este elemento". El círculo de cada color en el selector usa `background-color: currentColor`, y el anillo del elegido, `box-shadow: 0 0 0 2px currentColor`: los dos salen del mismo `color`.
- **Variables CSS desde React.** `style={{ "--color-elegido": ... }}` define una variable solo para ese elemento y sus hijos. El icono elegido la usa para pintarse del color de la lista.

### Panel y contadores

- **Compartir la caché.** El panel llama a `useTareas(lista.id)`, igual que la columna. TanStack Query ve que es la misma clave y no hace otra petición: los dos leen los mismos datos y cambian a la vez.
- **`enabled: false`.** Para las listas ocultas, `useTareas(id, false)` no pide nada al servidor. Si sus tareas ya estaban en la caché, las devuelve igualmente; por eso el panel solo las usa si la lista es visible.
- **Dos fuentes para un mismo número.** Lista visible: se cuentan sus tareas (al instante). Lista oculta: el número del servidor. Y al ocultarla, `listaConCambios` pasa el número de una fuente a la otra para que no se vea un número viejo.
- **Un número para la vista y una frase para el oído.** El contador enseña "4"; el lector de pantalla lee "4 pendientes", de un `<span class="solo-lector">`. Esa clase deja el texto en la página, pero sin ocupar sitio ni verse.
- **El nombre de un botón dice lo que hará.** El ojo se llama "Ocultar «Casa»" o "Mostrar «Casa»", según cómo esté la lista.
- **Romper un círculo de importaciones.** `tareas.ts` necesitaba la clave de las listas y `listas.ts` ya usaba la de las tareas. Las dos claves se mudaron a `api/claves.ts`, que no importa nada.
- **`min-width: 0` en un hijo de flex.** Sin él, un elemento flexible no se hace más estrecho que su contenido: la fila de columnas empujaría al panel en vez de desplazarse en horizontal.

### El selector, con teclado

- **"Roving tabindex".** La rejilla tiene 229 botones. Si todos fueran paradas del tabulador, llegar a "Hecho" costaría 229 Tabs. Solo uno tiene `tabIndex={0}` (el elegido, o el último que tuvo el foco); los demás, `-1`. Dentro, las flechas mueven el foco: ← → de uno en uno, ↑ ↓ de fila en fila (8 iconos por fila, la misma cifra en el código y en el CSS).
- **Una trampa de foco con distintos elementos.** La de `Confirmacion` solo tenía botones. Esta busca `input, button:not([tabindex="-1"])`: el buscador, los colores, la parada de la rejilla y "Hecho". Solo interviene en los extremos (Tab en el último, Mayús+Tab en el primero); en medio, el navegador hace lo de siempre.
- **No enviar lo que no cambia.** Pulsar el color o el icono que ya tiene la lista no envía nada.

### Arrastrar con listas ocultas

- **Arrastrar entre algunas, colocar entre todas.** Las columnas son solo las visibles, pero las ocultas también tienen posición. `reordenar` dice "después de esta" mirando las visibles, y `colocarDespues` coloca la lista entre todas, como hace el backend. Si no, durante un momento las ocultas se verían desordenadas en el panel.

### Pruebas

- **Un backend falso que calcula como el de verdad.** Una prueba falló porque el backend falso devolvía siempre el mismo contador, y el de verdad lo calcula con las tareas. Se arregló el backend falso, no la app: una prueba vale lo que vale su imitación del servidor.
- **Buscar por la cabecera de la columna.** Con el panel, el nombre de cada lista sale dos veces. `findByText("Trabajo")` encontraba dos y fallaba. Ahora las pruebas buscan `findByRole("heading", { name: "Trabajo" })`, la cabecera de la columna: lo que se comprueba es lo mismo.
- **`within`.** `within(panel)` busca solo dentro del panel. Sirve para pulsar el ojo de "Casa" del panel y no otro botón con un nombre parecido.

## Fase 8C — Primera vez y diseño final

### Ilustraciones

- **SVG escrito a mano.** Un SVG es un dibujo hecho de formas (`circle`, `rect`, `path`) con coordenadas dentro de un `viewBox`. Como es código, va dentro de la app, pesa muy poco y se ve nítido a cualquier tamaño.
- **Colores por clase, no en el dibujo.** Cada forma lleva una clase (`ilustracion__fondo`, `ilustracion__principal`…) y `estilos.css` le da `fill: var(--verde)`. Cuando llegue el tema oscuro, los dibujos cambiarán de color sin tocarlos.
- **`path` y su `d`.** `M` mueve el lápiz a un punto, `L` traza una línea hasta otro, `C` una curva, `Z` cierra la forma. Las minúsculas (`l`) miden desde el punto anterior. Así está hecha la marca ✓: `M59 52 l8 8 l15 -16`.
- **Decorativo = `aria-hidden`.** Al lado de cada dibujo hay un texto que dice lo mismo, así que el lector de pantalla se lo salta.

### Animación

- **`@keyframes`.** Describe los pasos de una animación (`0%`, `50%`, `100%`), y `animation: nombre 350ms` la aplica. El "pop" de la casilla es `scale(0.8)` → `scale(1.25)` → `scale(1)`.
- **Esperar a que termine para cambiar los datos.** Si la tarea se completara al momento, se iría a Completadas (plegada) y la animación no se vería. Por eso `FilaTarea` primero se anima (`completando`) y, con `setTimeout`, 350 ms después, avisa del cambio. El temporizador se cancela si la fila desaparece antes (la función que devuelve `useEffect` se ejecuta al desmontar).
- **Una misma cifra en dos sitios.** `DURACION_COMPLETAR` (en el código) y `--duracion-completar` (en el CSS) tienen que ser iguales. Cada una avisa con un comentario de dónde está la otra.
- **"Reducir movimiento".** Los sistemas tienen un ajuste de accesibilidad para quitar animaciones (a algunas personas les marean). El navegador lo cuenta con `matchMedia("(prefers-reduced-motion: reduce)")`. Si está activado, no hay espera ni animación; y en CSS, `@media (prefers-reduced-motion: reduce)` apaga cualquier otra.
- **Una prueba que encontró un fallo de verdad.** Durante la animación, la casilla ya sale marcada; un segundo clic la desmarcaba y enviaba "pendiente" y, después, "completada". Ahora ese segundo clic cancela la animación sin enviar nada.

### Diseño

- **Una casilla con otro aspecto, sin dejar de ser casilla.** `appearance: none` quita el dibujo del navegador; con `border-radius: 50%` es un círculo, y `:checked` la pinta verde con una marca blanca (un SVG pequeño en `background-image`). Sigue siendo un `<input type="checkbox">`: el teclado (espacio) y el lector de pantalla ("casilla, marcada") funcionan igual.
- **Un icono relleno o hueco.** La estrella de Lucide es un contorno; `fill="currentColor"` la rellena del color del texto. Así una sola pieza sirve para favorita y no favorita.
- **Girar en vez de cambiar de icono.** La flecha de Completadas es siempre la misma (›); abierta, `transform: rotate(90deg)` la pone mirando hacia abajo, con una pequeña transición.
- **Letra propia con Fontsource.** `import "@fontsource-variable/google-sans-flex"` mete los archivos de la letra en la app. Es una letra *variable*: un solo archivo tiene todos los grosores. Y va partida por alfabetos (`unicode-range`): el navegador solo descarga la parte que necesita, la latina.

### Datos

- **`useQueries`.** Como `useQuery`, pero para una lista de consultas que cambia (una por columna visible). Con las mismas claves que las columnas, comparte su caché: la cabecera cuenta las tareas de hoy sin pedir nada más.
- **Una consulta reutilizable.** `consultaTareas(id)` devuelve la clave y cómo pedir las tareas. La usan `useTareas` y `useQueries`, sin repetir la dirección de la API.
- **`_zero` en las traducciones.** `paraHoy_zero` ("nada para hoy"), `paraHoy_one` y `paraHoy_other`: i18next elige según `count`.
- **Una clase para el aspecto, otra para el dato.** Las subtareas de una favorita se pintan en amarillo con `tarea--padre-favorita`, y no con `tarea--favorita`. Así cada clase dice una cosa cierta: "esta tarea es favorita" o "su tarea padre lo es". Las dos comparten la misma regla CSS (dos selectores separados por coma).
- **El orden en CSS decide los empates.** Una subtarea vencida de una favorita tiene dos fondos posibles. Las dos reglas pesan lo mismo, así que gana la que va después en el archivo: la de vencida, el rojo.

## Fase 8D — Ajustes del diseño tras probarlo

### Paso 1: subtareas dentro de la tarea desplegada

- **Pasar un trozo de pantalla como dato.** `GrupoTareas` prepara la lista de subtareas como un `ReactNode` (un trozo de JSX ya montado) y decide dónde va: debajo de la fila o, si la tarea está desplegada, dentro de ella. `FilaTarea` y `DetalleTarea` solo la colocan; no saben pintar subtareas.
- **El árbol de React manda, no el de la página.** Las subtareas siguen dentro del `SortableContext` y del `DndContext` de su columna aunque se pinten dentro del detalle, porque en React siguen siendo hijas de los mismos componentes. Por eso se pueden seguir arrastrando.
- **`<section>` con nombre.** El bloque «Subtareas» es un `<section aria-labelledby>`: el lector de pantalla lo anuncia como una región llamada «Subtareas», y las pruebas lo encuentran con `getByRole("region", { name: "Subtareas" })`.
- **Selectores según el sitio.** `.detalle .tarea--subtarea` solo afecta a las subtareas que están dentro de una tarea desplegada: allí van sin sangría y sin un segundo fondo amarillo encima del de su tarea.

### Paso 2: fechas

- **Cambiar una regla del spec es cambiar sus pruebas.** Había una prueba que decía «una tarea de hoy no está vencida aunque su hora haya pasado». Con la regla nueva, esa prueba tenía que cambiar: ahora comprueba lo contrario, con una tabla de horas (antes, justo ahora y después).
- **Comparar horas como texto.** "08:00" < "12:00" funciona igual que con las fechas "AAAA-MM-DD": con dos cifras siempre, el orden alfabético es el del tiempo. Por eso `horaEn` usa `hourCycle: "h23"` (de 00 a 23, nunca "24:00").
- **Un reloj que avisa (`useSyncExternalStore`).** Es la forma que tiene React de escuchar algo de fuera de React. Se le dan dos funciones: `suscribir` (empieza a escuchar y devuelve cómo dejar de hacerlo) e `instantanea` (cómo está ahora). React redibuja solo si la instantánea cambia. El reloj devuelve un texto ("2026-11-22 09:05"), y no un objeto, porque dos textos iguales son iguales y dos objetos con lo mismo dentro no lo son: con un objeto, React redibujaría siempre.
- **Un temporizador para todos.** El reloj arranca cuando el primer componente lo escucha y se para cuando se va el último. Cien filas no crean cien temporizadores.
- **Un campo invisible encima de la pastilla.** La pastilla «Hoy» es lo que se ve; encima está el `<input type="date">` de siempre, con `opacity: 0` y del mismo tamaño. Al pulsar, se pulsa el campo; `showPicker()` abre el calendario del navegador. El teclado, el lector de pantalla y las pruebas siguen usando el campo de verdad.
- **`:has()` en CSS.** `.pastilla:has(.pastilla__campo:disabled)` es "la pastilla que tiene dentro un campo desactivado": así se apaga la de la hora sin fecha sin tocar el código.
- **Pruebas que no dependen de la zona horaria.** En Docker las pruebas van en UTC; en Windows, en la hora de Madrid. Las pruebas nuevas no escriben horas a mano: las calculan con `horaEn(zonaHoraria(), instante)`, igual que la app. Se comprobaron en las dos zonas.
- **Adelantar el tiempo en una prueba.** `vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] })` y `vi.advanceTimersByTime(2 * 60 * 1000)`: pasan dos minutos al instante, el reloj de la app salta y la tarea se pone en rojo. `act()` le dice a React que lo que pasa dentro cambia la pantalla.

### Paso 3: títulos y descripción

- **Una propiedad con un efecto que no esperas.** `field-sizing: content` hace que la caja de la descripción crezca con lo que escribes, pero en Chrome también la estrechaba al ancho del texto (se veía en tu captura). `min-width: 100%` y `max-width: 100%` la obligan a ocupar todo el ancho y siguen dejándola crecer hacia abajo.
- **Cortar un texto a varias líneas (`line-clamp`).** `-webkit-line-clamp: 2` (con `display: -webkit-box` y `overflow: hidden`) enseña dos líneas y pone "…" en la última si no cabe. Con `text-overflow: ellipsis` solo se puede cortar en una línea.
- **`white-space: pre-line`.** Respeta los saltos de línea que escribiste en la descripción, pero sigue juntando los espacios repetidos.
- **El grosor de la letra.** Una letra variable admite cualquier grosor entre 1 y 1000: 400 es el normal, 500 un poco más marcado (los títulos) y 600 seminegrita (el título de la tarea desplegada y las etiquetas).
- **Lo que una prueba no puede ver.** jsdom no pinta, así que no sabe si el texto ocupa dos líneas. La prueba comprueba lo que sí se puede (que la descripción va entera) y el corte se mira en el navegador.

## Fase 9A — Favoritas y búsqueda (backend)

### Base de datos

- **Extensiones de PostgreSQL.** PostgreSQL trae añadidos que no están encendidos hasta que se piden. `unaccent` es uno: da la función `unaccent('Ética') = 'Etica'`. La migración 0007 no toca ninguna tabla, solo ejecuta `CREATE EXTENSION IF NOT EXISTS unaccent`. Como viene dentro de la imagen `postgres:17-alpine`, no hay que instalar nada.
- **Una migración se aplica al arrancar.** En `compose.yml`, el backend arranca con `alembic upgrade head && uvicorn …`. `--reload` recarga el código Python al guardar, pero no vuelve a lanzar Alembic. Por eso, tras añadir una migración, hay que reiniciar el contenedor (`docker compose restart backend`).

### Buscar texto en SQL

- **`LIKE` e `ILIKE`.** `titulo LIKE '%examen%'` es "el título contiene «examen»": `%` significa "cualquier texto, también nada". `ILIKE` hace lo mismo sin distinguir mayúsculas. Con `unaccent` a los dos lados, tampoco distingue tildes: `unaccent(titulo) ILIKE unaccent('%etica%')`.
- **Escapar los comodines.** En un patrón, `%` y `_` son comodines (`_` es "una letra cualquiera"). Si buscas «100%» tal cual, también encontrarías «1000 euros». `escapar_like` pone una `\` delante de cada uno («esto va tal cual») y `escape="\\"` le dice a PostgreSQL cuál es ese carácter.
- **Lo que escribes nunca se pega al SQL.** SQLAlchemy envía el texto buscado como un parámetro aparte, no metido dentro de la orden SQL. Así, buscar `'; DROP TABLE tareas; --` solo busca ese texto (esto evita la llamada "inyección SQL").

### Consultas con varias tablas

- **`join` y `outerjoin`.** `join(Lista, …)` une cada tarea con su lista: así se dejan fuera las tareas de una lista borrada y se ordena por el orden de las listas. `outerjoin(Padre, …)` trae el título de la tarea padre **si la tiene**; un `join` normal dejaría fuera las tareas principales, que no tienen padre.
- **Una tabla unida consigo misma (`aliased`).** La tarea padre es otra fila de la misma tabla `tareas`. Para unir la tabla consigo misma, SQL necesita dos nombres; `aliased(Tarea, name="padre")` crea el segundo.
- **Elegir columnas sueltas.** `select(Tarea, Padre.titulo)` devuelve parejas: la tarea entera y solo el título de su padre. `add_columns(Lista.modo_orden)` añade una columna más a una consulta ya hecha.
- **`nulls_last()`.** Al ordenar de mayor a menor (`desc`), PostgreSQL pone los vacíos (NULL) primero. `nulls_last()` los manda al final.
- **Ordenar en SQL y después en Python.** SQL decide qué entra en los 100 resultados (primero las pendientes; de las completadas, las más recientes) y el orden de las listas. Dentro de cada lista se reutiliza `ordenar_tareas`, la misma función que ordena la columna: así una lista por fecha sale por fecha, sin repetir la regla.

### API

- **Parámetros en la dirección.** `GET /api/tasks/search?q=examen`: lo que va después de `?` son parámetros de consulta. En FastAPI, `q: Annotated[str, Query(max_length=500)]` lo lee de ahí (y no del cuerpo), y como no tiene valor por defecto, es obligatorio: sin `q`, 422.
- **Un esquema que hereda de otro.** `class TareaEncontrada(TareaLeer)` tiene todos los campos de `TareaLeer` más `padre_titulo`. `model_copy(update=…)` hace una copia con ese campo cambiado.
- **Las direcciones fijas, antes que las variables.** `/tasks/favorites` y `/tasks/search` van antes que `/tasks/{tarea_id}` en `rutas/tareas.py`. FastAPI prueba las direcciones en orden, y si un día hubiera un `GET /tasks/{tarea_id}`, "favorites" se tomaría por un id.

### Pruebas

- **`monkeypatch`.** Cambia algo solo durante una prueba y lo deja como estaba al terminar. Con `monkeypatch.setattr(vistas, "MAXIMO_RESULTADOS", 3)` se prueba el límite con 4 tareas, en vez de crear 101.
- **`params=` en el cliente de pruebas.** `cliente.get(url, params={"q": "100%"})` construye `?q=100%25` como lo haría el navegador. Escribir la dirección a mano con `%` o tildes daría una dirección mal formada.

## Fase 9B — Navegación y vista Favoritas (frontend)

### La pantalla, en la dirección

- **La parte `#` de la dirección.** Lo que va después de `#` (el "fragmento") es solo del navegador: no se envía al servidor. Por eso sirve para recordar en qué pantalla estás sin tocar Caddy ni el backend, y sobrevive a una recarga.
- **El historial del navegador.** `history.pushState(null, "", "#favoritas")` cambia la dirección y añade una entrada al historial, **sin recargar** la página. Atrás y Adelante recorren esas entradas y avisan con el evento `popstate`. `pushState` no avisa a nadie, así que `irA` lanza ese mismo evento a mano (`dispatchEvent`). Así, un solo "escuchador" vale para los dos casos.
- **`useSyncExternalStore`, otra vez.** Como el reloj de la 8D: la dirección está fuera de React, y React se suscribe a sus cambios. La "instantánea" es un texto (`"favoritas"`), así que React solo redibuja si cambia de verdad.
- **Sin librería.** react-router hace esto y mucho más (direcciones con partes variables, enlaces…). Para dos o cuatro pantallas sin partes variables, 30 líneas propias bastan y se entienden enteras.

### Componentes

- **Reutilizar la fila, cambiar quién la maneja.** En una columna, la columna tiene los hooks de su lista y se los pasa a cada `FilaTarea`. En Favoritas cada tarea puede ser de una lista distinta, así que cada `TareaSuelta` crea los suyos con `tarea.lista_id`. La fila es la misma: no sabe dónde está.
- **Un componente que se usa a sí mismo.** Las subtareas de una `TareaSuelta` desplegada son también `TareaSuelta` (con `esSubtarea`). Como una subtarea no tiene subtareas, nunca hay más de un nivel.
- **Pedir solo lo que hace falta.** `useTareas(lista_id, activa)` solo pide las tareas de la lista cuando la tarea está desplegada. Si su columna está a la vista, ya están en la caché y no hay ninguna petición.
- **`aria-current="page"`.** Marca el botón de la pantalla en la que estás. El lector de pantalla dice "página actual", y el CSS lo usa para resaltarlo (`[aria-current="page"]`), sin una clase aparte.
- **Un espacio para el lector de pantalla.** El nombre de un botón se forma juntando sus textos. «Favoritas» + «2 pendientes» salía «Favoritas2 pendientes» (lo detectó una prueba). Un `{" "}` entre los dos lo arregla, y en un contenedor `flex` ese espacio no se ve.

### Caché

- **Claves con el mismo principio.** `["vistas", "favoritas"]` y (en la 9C) `["vistas", "busqueda", "examen"]` empiezan igual. `invalidateQueries({ queryKey: ["vistas"] })` y `getQueriesData({ queryKey: ["vistas"] })` alcanzan a todas las que empiezan así.
- **Un cambio optimista en varias cachés.** Una tarea puede estar a la vez en su columna y en Favoritas. Los hooks cambian las dos al instante, guardan cómo estaban ("antes") y, si el servidor falla, las devuelven las dos.
- **Invalidar no siempre es pedir.** `invalidateQueries` solo vuelve a pedir ya las consultas que se están viendo; las demás quedan marcadas como viejas y se piden cuando vuelven a la pantalla. Por eso invalidar las vistas después de cada cambio no cuesta nada si no estás en Favoritas.
- **Genéricos de TypeScript (`<T extends Tarea>`).** `aplicarReglas<T extends Tarea>(tareas: T[], …): T[]` acepta tareas normales o tareas con algo más (`padre_titulo`) y devuelve el mismo tipo que recibe. Sin eso, la de Favoritas perdería `padre_titulo` por el camino.

### Pruebas

- **La dirección pasa de una prueba a otra.** Todas las pruebas de un archivo comparten la misma ventana. Por eso `preparar.ts` vuelve a `/` después de cada una.
- **Un espía (`vi.spyOn`).** Cuenta las llamadas a una función sin cambiar lo que hace. Contar las entradas del historial (`history.length`) fallaba: después de Atrás, añadir una entrada borra las de Adelante, y el número no sube.
- **Pulsar Atrás en una prueba.** `history.back()` no es instantáneo: avisa con `popstate` un momento después. La prueba espera a ese evento dentro de `act()`.

## Fase 9C — Búsqueda (frontend)

### Esperar a que dejes de escribir

- **Debounce ("esperar a la calma").** Al escribir «examen», el texto cambia seis veces. En vez de buscar seis veces, cada tecla pone un temporizador a cero, y solo cuando pasan 300 ms sin teclear se busca. `useTextoConEspera` lo hace con un `setTimeout` dentro de un `useEffect`.
- **Limpiar el efecto.** La función que devuelve un `useEffect` se ejecuta antes del siguiente (y al desaparecer el componente). Aquí anula el temporizador viejo con `clearTimeout`: por eso cada tecla vuelve a empezar la espera.
- **Un reloj de mentira en las pruebas.** `vi.useFakeTimers()` para el tiempo, y `vi.advanceTimersByTime(299)` lo avanza a mano. Así se prueba "a los 299 ms todavía no, a los 300 sí" sin esperar de verdad.

### Componentes

- **Mantener un componente vivo.** React reutiliza un elemento si sigue en el mismo sitio del árbol. Antes, Tareas y Favoritas tenían cada una su cabecera. Si el buscador hubiera estado en las dos, al aparecer los resultados se habría creado otro campo y habrías perdido el cursor a mitad de palabra. Ahora la cabecera es una sola y solo cambian sus textos.
- **Un estado que "caduca" sin efectos.** La búsqueda se guarda junto con la pantalla en la que la escribiste (`{ vista, texto }`). Si la pantalla cambia (Atrás), ya no coincide y se trata como vacía. Es más sencillo y más seguro que un `useEffect` que la borre al cambiar de pantalla.
- **`role="search"` y `type="search"`.** El primero marca la zona como "búsqueda" para el lector de pantalla. El segundo hace que el campo sea un "cuadro de búsqueda" (`searchbox`, en las pruebas). Algunos navegadores le ponen su propia X; se quita con CSS, porque ya hay una nuestra que funciona igual en todos.
- **`aria-live="polite"`.** El lector de pantalla lee en voz alta un texto cuando cambia, sin mover el cursor. Así oyes «3 tareas encontradas» mientras sigues en el buscador.

### Caché y peticiones

- **Seguir enseñando lo anterior (`keepPreviousData`).** Cada texto es otra clave, así que, para TanStack Query, «exam» y «examen» son consultas distintas. Sin nada más, entre una y otra se vería «Buscando…» y la pantalla parpadearía. Con `placeholderData: keepPreviousData`, se siguen viendo los resultados anteriores hasta que llegan los nuevos, e `isPlaceholderData` dice si lo que se ve es aún lo anterior.
- **Una consulta que no se lanza (`enabled`).** Con el texto vacío, `enabled: false`: no se pregunta al servidor.
- **Lo que escribes, dentro de una dirección (`encodeURIComponent`).** En una dirección, `&`, `%`, `?` o `#` tienen significado. `encodeURIComponent("100% & más")` da `100%25%20%26%20m%C3%A1s`, y el servidor lo devuelve a su forma original. Sin eso, `&` cortaría el parámetro.
- **Claves que ya estaban preparadas.** Como la clave de la búsqueda empieza por `"vistas"`, completar o eliminar una tarea desde los resultados ya funcionaba con lo hecho en la 9B: no ha hecho falta tocar `api/tareas.ts`.

### Pruebas

- **Esperar de verdad, a veces.** En las pruebas de la pantalla, los 300 ms se esperan de verdad: `findBy…` reintenta hasta 1 segundo. `userEvent.type` escribe todas las letras seguidas, así que se comprueba que sale **una sola** petición, no una por letra.

## Fase 9D — La búsqueda filtra la pantalla

### Filtrar en el navegador o preguntar al servidor

- **Depende de dónde estén los datos.** La búsqueda de la 9C preguntaba al servidor porque buscaba también en las listas ocultas, cuyas tareas no están en el navegador. Al cambiar a "filtra lo que se ve", todo lo que hay que mirar ya está en la caché: filtrar ahí es instantáneo, funciona sin red y no carga al servidor.
- **Sin espera.** La espera de 300 ms (*debounce*) servía para no hacer una petición por letra. Sin peticiones, filtrar con cada tecla no cuesta nada, así que se quitó.
- **Quitar código también es trabajo.** La ruta `GET /api/tasks/search`, su servicio y sus 26 pruebas se borraron. El código que nadie usa confunde a quien lo lee y hay que mantenerlo igual. La migración 0007 se queda: las migraciones son la historia de la base de datos, y deshacerla pediría otra migración.

### Componentes

- **Filtrar sin cambiar lo demás.** `filtrarGrupos` recibe los grupos que ya hace `agruparTareas` y devuelve menos, en el mismo orden. La columna sigue usando los de siempre para su contador («4 pendientes»), y los filtrados para pintar.
- **Mover una función compartida a su propio archivo.** `normalizar` estaba en `utilidades/iconos.ts`. Ahora la usa también el filtro de tareas, y pedírsela al archivo de los iconos sería raro. Por eso pasa a `utilidades/texto.ts`, y los dos la importan de ahí.
- **Por qué no se arrastra con un filtro puesto.** Al soltar una tarea, se guarda "va después de tal otra". Con tareas escondidas, "entre dos que se ven" puede ser muchos sitios distintos de la lista de verdad. Lo más claro es no permitirlo mientras buscas.
- **Lo que estás editando no se esconde.** Si cambias el título de una tarea desplegada y deja de coincidir, desaparecería a mitad de escribir. Por eso el filtro siempre deja pasar la tarea desplegada.

### Pruebas

- **Comprobar que una prueba de verdad vigila.** Se quitó un momento la regla de "la desplegada no se esconde" para ver que su prueba fallaba, y después se volvió a poner. Una prueba que pasa siempre, haga lo que haga el código, no protege de nada.

## Extra — Elegir fecha y hora

### Un calendario hecho a mano

- **Las cuentas, en UTC.** Para ir al día siguiente no se suman "24 horas" en la hora local: el día del cambio de hora (último domingo de octubre) dura 25 horas en Madrid, y te quedarías en el mismo día. En UTC todos los días duran 24 horas, así que `sumarDias` pasa el día a las 00:00 UTC, suma y vuelve a texto.
- **Un mes en semanas.** `semanasDelMes` mira qué día de la semana es el día 1, pone huecos (`null`) delante hasta el lunes, añade todos los días y rellena con huecos hasta completar la última semana. Siempre salen filas de 7.
- **Meses que no encajan.** Un mes después del 31 de enero no hay 31 de febrero: `sumarMeses` se queda con el último día del mes. El truco del "día 0" (`Date.UTC(año, mes + 1, 0)`) da el último día de un mes, también en años bisiestos.
- **Los nombres, de Intl.** «noviembre de 2026», «L M X J V S D» o «domingo, 29 de noviembre de 2026» los da `Intl.DateTimeFormat`, que ya sabe español (y sabrá inglés en la fase 12). Así no hay que escribir los nombres de los meses a mano.

### La ventana

- **Un portal (`createPortal`).** La ventana se pinta directamente en `<body>`, aunque el componente esté dentro de una tarea de una columna. Así ninguna columna puede quedar encima, y lo que hagan las columnas (desplazarse, moverse al arrastrar) no le afecta. Los eventos de React siguen subiendo por los componentes padre, por eso Escape lleva `stopPropagation`.
- **El fondo borroso (`backdrop-filter: blur(4px)`).** Desenfoca lo que hay detrás de un elemento. Junto con un poco de oscuro, hace que la vista vaya a la ventana.
- **Un `fieldset` desactivado** desactiva todo lo que lleva dentro: sin fecha, toda la parte de la hora queda apagada con una sola propiedad.
- **Devolver el foco.** Al cerrar la ventana, el foco vuelve a la pastilla que la abrió. Si no, quien usa el teclado se quedaría "perdido" al principio de la página.

### Teclado y lector de pantalla

- **Una rejilla con una sola parada del Tab ("roving tabindex"),** como la de los iconos. Solo el día con el foco tiene `tabIndex={0}`; los demás, `-1`. Las flechas mueven el foco y, si pasas del último día, el mes cambia solo, porque el mes que se ve es el del día con el foco.
- **`aria-current="date"`** marca el día de hoy, y **`aria-pressed`** el elegido. Cada día lleva su nombre entero («viernes, 20 de noviembre de 2026»), porque un «20» suelto no dice nada a quien no ve la tabla.
- **El espacio para el lector de pantalla, otra vez.** «Fecha:» oculto + «Hoy» salía «Fecha:Hoy». Un espacio dentro de un `span` oculto se pierde al juntar los textos; fuera (`{" "}`), no. Lo detectó una prueba, como en la 9B.


## Fase 10A — Llegar al calendario y la rejilla del mes

### Componentes

- **Subir el estado.** El mes que estás viendo lo necesitan dos partes de la pantalla: la cabecera (el título y ‹ Hoy ›) y la rejilla de debajo. Si lo guardara una de las dos, la otra no se enteraría al cambiarlo. Por eso se guarda en el componente que contiene a las dos, `PantallaTareas` (`mesVisto`), y este se lo pasa a cada una, junto con la función para cambiarlo (`onCambiar`).
- **`null` como "lo de siempre".** `mesVisto` es `null` hasta que pulsas ‹ o ›, y entonces se ve el mes de hoy. Así, si la app está abierta a medianoche del último día del mes, el calendario pasa solo al mes siguiente. Si guardara "noviembre" desde el principio, se quedaría en noviembre. **Hoy** vuelve a `null`.
- **Una tabla de verdad.** La rejilla es un `<table>`: los días de la semana son `<th scope="col">` y cada día es un `<td>`. Con unos `<div>` se vería igual, pero el lector de pantalla no sabría que el 13 está en la columna «viernes».
- **Se ve una cosa y se oye otra.** Una casilla enseña «13» (`aria-hidden`) y lleva escondido «viernes, 13 de noviembre de 2026» (`solo-lector`). La cabecera enseña «LUN» y se oye «lunes». Hoy lleva `aria-current="date"`, que el lector de pantalla lee como «fecha actual».
- **Reutilizar antes de escribir.** Las cuentas del mes ya estaban en `utilidades/calendario.ts`, hechas para la ventana «Fecha y hora». La vista de mes solo ha necesitado `rejillaDelMes`, que rellena los huecos con los días de los meses de al lado. Y además reutiliza `semanasDelMes` para saber cuántas semanas hacen falta.
- **Una función para dos archivos, en un tercero.** `conMayuscula` estaba escondida dentro de `fechas.ts`. Ahora la usa también el título del calendario, así que ha pasado a `utilidades/texto.ts`, como `normalizar` en la 9D.

### CSS

- **`table-layout: fixed`.** Las siete columnas miden lo mismo, haya lo que haya dentro. Sin esto, un día con un título largo ensancharía su columna.
- **Bordes sin repetir.** Cada casilla dibuja solo su borde derecho y el de abajo. La primera columna añade el de la izquierda, y la primera fila el de arriba. Así no salen bordes dobles entre casillas.
- **Esquinas redondas en una tabla.** Con `border-collapse: collapse` las esquinas no se pueden redondear. Con `separate` y `border-spacing: 0` se ve igual, y las cuatro casillas de las esquinas llevan su `border-radius`.
- **Un círculo con dos cifras.** El número de hoy tiene un alto fijo y un ancho mínimo igual, con `border-radius` de la mitad: con «3» es un círculo, y con «13» sigue siéndolo (o una pastilla, si no cabe).

### Pruebas

- **Fijar el día.** `vi.useFakeTimers({ toFake: ["Date"] })` y `vi.setSystemTime(...)` hacen creer a la app que es el 13 de noviembre de 2026. Solo se finge la fecha: los temporizadores siguen siendo de verdad, porque los clics de `userEvent` los necesitan.
- **Buscar por lo que oye el lector de pantalla.** `getAllByRole("cell")` da las casillas, y `toHaveAccessibleName("lunes, 26 de octubre de 2026")` comprueba el nombre que se oye. Así la prueba vigila a la vez la rejilla y que sea accesible.
- **Las pruebas, dentro del contenedor.** `node_modules` vive dentro del contenedor del frontend (las librerías de Linux no sirven en Windows), así que las pruebas se lanzan con `docker compose exec frontend npx vitest run`.

## Fase 10B — Las tareas en el mes

### Datos

- **Juntar varias consultas (`useQueries` con `combine`).** `useQueries` lanza una consulta por lista, y `combine` decide qué devuelve el hook: aquí, todas las tareas en una sola lista. Como las claves son las mismas que las de las columnas, no hay peticiones nuevas: se lee lo que ya está en la caché.
- **Lo calculado no se guarda.** Las tareas de cada día no se guardan en ningún sitio: se calculan cada vez que se pinta, a partir de la caché. Por eso, al completar una tarea o al ocultar una lista, el calendario cambia solo, sin código para "avisarle".
- **Un `Map` para buscar rápido.** `tareasPorDia` devuelve un `Map` de día → tareas, y la casilla de cada día pide solo las suyas (`porDia.get(dia)`). Lo mismo para las listas por su id. Así no hace falta recorrer todas las tareas en cada una de las 42 casillas.
- **Ordenar con varios criterios.** Una función de comparación devuelve un número negativo (va antes), positivo (va después) o 0 (empate). Con `||` se encadenan criterios: si el primero da 0, decide el siguiente.

### Componentes

- **Funciones genéricas (`repartirDia<T>`).** El reparto entre etiquetas y «+N» no necesita saber qué es una tarea: funciona con cualquier lista. Por eso la prueba lo comprueba con números (`[0, 1, 2…]`), que es más fácil de leer.
- **Cortar un texto con «…».** Hacen falta tres cosas a la vez: `white-space: nowrap` (una sola línea), `overflow: hidden` (esconder lo que sobra) y `text-overflow: ellipsis` (los puntos). Dentro de un `flex`, el texto necesita además `min-width: 0`, porque si no, no se deja encoger.
- **Lo que no se ve, también para el lector de pantalla.** El «+3» solo enseña un número; escondido va «3 tareas más: Tres, Cuatro, Cinco». Al pasar el ratón, los mismos títulos (`title`).

### Pruebas

- **`toHaveStyle` y las variables CSS.** jsdom, el navegador de mentira de las pruebas, no sabe comparar colores escritos con `var(--lista-morado-fondo)`, y `toHaveStyle` fallaba aunque el color estaba bien. La prueba mira directamente el atributo `style`.
- **Un backend de mentira que cambia.** El de estas pruebas guarda lo que le envías (completar una tarea, ocultar una lista) y lo devuelve en la siguiente petición, como el de verdad. Así se prueba el recorrido entero: completar en Tareas y ver que ya no está en el calendario.

## Fase 10C — Vista de semana

### Estado

- **Guardar lo mínimo.** El calendario no guarda «el mes» y «la semana» por separado: guarda el modo y **un día**. El mes y la semana se calculan a partir de ese día. Así, al pasar de Mes a Semana y volver, no hay que sincronizar dos cosas: simplemente se mira el mismo día de otra forma.
- **Ampliar un estado sin romper lo de antes.** `mesVisto` (un texto) pasó a ser `{ modo, dia }` (un objeto). Las pruebas de la 10A no cambiaron, porque prueban lo que se ve (títulos, botones), no cómo está guardado por dentro.

### Textos

- **Rangos de fechas con Intl (`formatRange`).** Escribir «9–15 nov 2026» a mano obligaría a decidir cuándo repetir el mes o el año («30 nov – 6 dic 2026», «28 dic 2026 – 3 ene 2027»). `formatRange` ya lo sabe hacer, y en cualquier idioma.
- **Espacios que no lo parecen.** Alrededor del guion, Intl pone un *espacio fino* (U+2009), más estrecho que el normal. En pantalla no se distingue, pero una prueba que compara con un espacio normal falla. En las pruebas se escribe ` `.
- **`aria-pressed`.** Marca un botón como «pulsado» (Mes o Semana). Es como `aria-current` del panel, pero para botones que eligen una opción en vez de llevar a otra pantalla.

### Herramientas

- **Git Bash cambia las rutas.** Al escribir `/tmp/algo` en Git Bash, lo convierte en una ruta de Windows (`C:/Users/.../Temp/algo`) antes de pasarla a un programa. Si ese programa es `docker compose exec`, la ruta llega al contenedor, que es Linux, y allí es una carpeta relativa: acabó creando una carpeta `C:` dentro de `frontend/`. Se evita con `MSYS_NO_PATHCONV=1` delante del comando.

## Fase 11A — Crear una tarea con fecha (backend)

- **Un campo opcional en un esquema.** `fecha: date | None = None` en `TareaCrear`: si el frontend no la envía, vale `None` y todo sigue como antes. Así, las columnas, que crean tareas sin fecha, no han tenido que cambiar.
- **Pydantic comprueba la fecha.** Como el campo es de tipo `date`, «13/11/2026», «2026-02-30» (no existe) o «mañana» dan un **422** antes de llegar al servicio, sin escribir ninguna comprobación a mano.
- **Lo que el esquema no conoce, se ignora.** Si se envía `"hora"` al crear, Pydantic lo descarta, porque `TareaCrear` no tiene ese campo. Hay una prueba que lo vigila: la tarea se crea sin hora.
- **En un solo paso.** Crear la tarea y después ponerle la fecha con un `PATCH` serían dos peticiones: si fallara la segunda, quedaría una tarea sin fecha que no saldría en el día donde la creaste. Con la fecha en el `POST`, o se crea entera o no se crea.
- **Probar contra el servidor de verdad sin la contraseña.** Un script dentro del contenedor del backend (`docker compose exec -T backend python - < script.py`) usa las piezas de la propia app: crea una sesión temporal en la base de datos (como `iniciar_sesion`, pero sin comprobar la contraseña), hace las peticiones a `http://localhost:8000` con su cookie y, en un `finally`, borra la lista de prueba, sus tareas y la sesión. `finally` se ejecuta aunque algo falle por el camino, así que no queda basura en tus datos.

## Fase 11B — Abrir un día

### Componentes

- **El clic «sube» (burbujeo).** Un clic en un botón o en una etiqueta llega primero a ese elemento y después a todos los que lo contienen, hasta arriba. Por eso basta con un `onClick` en la casilla (`<td>`): el clic en el número, en una etiqueta o en el «+N» también la abre. El número no necesita su propio `onClick`.
- **El teclado también hace clic.** Pulsar Enter (o Espacio) sobre un `<button>` produce un clic, igual que el ratón. Por eso el número es un botón: con Tab llegas a él y con Enter abres el día, sin código extra. Una casilla sola (`<td>`) no se puede alcanzar con Tab.
- **`aria-expanded`.** Le dice al lector de pantalla si lo que abre ese botón está abierto o cerrado. `aria-controls` dice qué parte de la página abre (el panel, por su `id`).
- **`key` para empezar de cero.** Si a un componente le cambias la `key`, React lo tira y crea uno nuevo, con su estado vacío. El panel lleva `key={dia}`: al abrir otro día, no se queda desplegada la tarea del día anterior.
- **Copiar un objeto cambiando solo una parte (`...estado`).** `{ ...estado, abierto: dia }` es «lo mismo que había, pero con otro día abierto». Así ‹ ›, Hoy y Mes | Semana no cierran el panel sin querer: solo tocan su parte.
- **Reutilizar en vez de repetir.** El panel no tiene código propio para ordenar ni para completar: usa `tareasPorDia` (el mismo orden que la casilla) y `TareaSuelta` (la fila de Favoritas). Lo nuevo es solo el marco.

### Estilos

- **Un borde que no mueve nada.** El día abierto lleva `box-shadow: inset 0 0 0 2px`: una sombra sin difuminar, por dentro. Parece un borde, pero no ocupa sitio, así que la casilla no cambia de tamaño, y sigue las esquinas redondas.

### Pruebas

- **`<aside>` es «complementary».** El panel izquierdo también es un `<aside>`, así que `getByRole("complementary")` encontraba dos. La prueba busca el del día por su nombre (el título que empieza por «Viernes, …»), que sale de `aria-labelledby`.
- **El formato del código.** El proyecto no tiene Prettier instalado; con `npx prettier` se descarga y formatea a 80 columnas, distinto del resto del código. Con `--print-width 100` queda como lo demás.

## Fase 11C — Crear tareas desde el día

- **Un campo opcional que se envía solo si hace falta.** `...(fecha ? { fecha } : {})` mete `fecha` en el cuerpo de la petición solo si hay fecha. Así las columnas, que crean tareas sin fecha, envían exactamente lo mismo que antes.
- **`useRef`: una referencia a un elemento de la página.** `useRef` guarda un objeto que no cambia entre pintadas; al ponerlo en `ref={campo}`, React deja dentro el `<input>` de verdad. Con `campo.current.focus()` el cursor vuelve al campo después de pulsar Añadir, para escribir otra tarea seguida.
- **Los hooks, siempre y en el mismo orden.** React reconoce cada hook por su orden, así que no pueden ir dentro de un `if`. `useCrearTarea` se llama siempre, aunque no haya ninguna lista visible (con `""`, y entonces no se usa); el `if` que pinta el aviso va después.
- **Elegir con un valor por defecto.** `visibles.find(...) ?? visibles[0]`: la lista elegida si sigue visible; si no (o si aún no has elegido), la primera. `??` significa «si lo de la izquierda no existe, usa lo de la derecha».
- **`<label htmlFor>`.** Une un texto con su campo por el `id`: al pulsar «Lista» se abre el desplegable, y el lector de pantalla dice «Lista» al llegar a él. Las pruebas encuentran el campo por ese mismo nombre (`getByRole("combobox", { name: "Lista" })`).
- **Probar lo que se envía.** El backend de mentira guarda cada petición (`llamadas(fetchFalso, "POST")`), y la prueba comprueba el cuerpo exacto: `{ lista_id, titulo, fecha }`. Así se vigila que el título llegue sin los espacios de los lados y que la fecha sea la del día abierto.


## Fase 12A — Guardar los ajustes (backend)

- **Una tabla de una sola fila.** Hay un solo usuario, así que hay unos solos ajustes. La fila siempre tiene `id = 1`, y la regla `CHECK (id = 1)` hace que PostgreSQL rechace cualquier otra. Es una red de seguridad en la propia base de datos: aunque un error en el código intentara crear una segunda fila, no podría.
- **Una migración que también crea datos.** La 0008 crea la tabla y, con un `INSERT`, su única fila con los valores por defecto. Así, al actualizar el VPS, los ajustes ya existen.
- **«Leer o crear» sin tropezar.** `obtener_ajustes` busca la fila y, si falta, la crea con `INSERT … ON CONFLICT DO NOTHING`: «créala; si ya existe, no hagas nada y no des error». Si dos peticiones llegan a la vez y las dos ven que falta, solo una la crea y la otra sigue tan tranquila.
- **Vacío = sin elegir.** `idioma` y `zona_horaria` empiezan en `NULL` (en Python, `None`). Es distinto de «español» o «Madrid»: dice «todavía nadie ha elegido», y así el frontend sabe que tiene que guardar los del navegador (decisión 33).
- **El catálogo de zonas horarias (IANA).** Es una lista mundial, mantenida por voluntarios, con todas las zonas («Europe/Madrid», «America/Bogota») y sus cambios de hora a lo largo de la historia. Python la lee con `zoneinfo`: `available_timezones()` da todos los nombres. Algunos sistemas no la traen; la librería `tzdata` es una copia que se instala con `pip`, para no depender de eso.
- **`@cache`: calcular una vez y recordar.** Leer el catálogo entero cuesta un poco. Con `@cache` encima de la función, la primera llamada lo lee y las siguientes devuelven lo mismo al momento.
- **`AfterValidator`: una comprobación propia en el esquema.** Pydantic primero comprueba que la zona es texto y después llama a `comprobar_zona`. Si esta lanza un `ValueError`, la API responde **422** con su mensaje, igual que con un color que no está en la paleta.
- **Instalar una librería en un contenedor que ya está en marcha.** `pip install` dentro del contenedor sirve para probar ya, pero se pierde al recrearlo. Lo que dura es añadirla a `requirements.txt` y reconstruir la imagen (`docker compose up -d --build backend`).

## Fase 12B — Pantalla Ajustes y tema

### Estilos

- **Un tema = otro juego de variables.** Las reglas de CSS no saben nada del tema: dicen `color: var(--texto)`. El tema oscuro solo redefine las variables con `:root[data-tema="oscuro"] { --texto: #e3e8e5; ... }`. Por eso, antes de poder hacerlo, hubo que convertir en variables los 15 colores que estaban escritos a mano.
- **Un nombre por uso, no por color.** `--verde-oscuro` servía para dos cosas: texto verde y fondo de un botón al pasar el ratón. En claro coincidían, pero en oscuro el texto tiene que ser un verde claro y el fondo del botón no. Se separaron en `--verde-oscuro` y `--verde-hover`, y el blanco de encima de los botones pasó a `--sobre-verde`.
- **En oscuro, los colores se aclaran.** Un azul fuerte que se lee bien sobre blanco apenas se ve sobre casi negro. Los colores de las listas y el verde son más claros en oscuro, y los fondos suaves son el mismo color con transparencia (`rgb(130 169 245 / 0.16)`), que se mezcla con lo que tenga debajo.
- **Contraste (WCAG).** La norma de accesibilidad mide cuánto se distingue un texto de su fondo, de 1:1 (igual) a 21:1 (negro sobre blanco), y pide al menos 4,5:1 para el texto normal. Los tonos del tema oscuro se calcularon y comprobaron con esa fórmula.
- **`color-scheme`.** Le dice al navegador en qué tema está la página, para que pinte en ese tema lo que dibuja él: barras de desplazamiento, desplegables, casillas.
- **`:has()`: estilo según lo que hay dentro.** `.ajustes__opcion:has(input:checked)` es «la opción cuyo radio está elegido». Así la etiqueta entera se ve como un botón pulsado, aunque lo elegido de verdad sea el `<input>` escondido dentro.

### Componentes

- **`prefers-color-scheme` y `matchMedia`.** El sistema dice si está en claro u oscuro con esa «media query». Desde JavaScript se pregunta con `matchMedia("(prefers-color-scheme: dark)")`: `.matches` dice la respuesta, y el evento `change` avisa cuando cambia. `useTema` escucha solo en automático y deja de escuchar al cambiar de tema (la función que devuelve `useEffect`).
- **`localStorage`: lo que recuerda este navegador.** Es un pequeño almacén de textos que sigue ahí al cerrar el navegador, distinto en cada dispositivo. Los ajustes viven en el servidor y necesitan sesión, así que el navegador guarda una copia del último tema para la pantalla de inicio de sesión. Puede fallar (navegación privada estricta), y por eso cada uso va dentro de un `try`.
- **Un script antes que la app.** El código de React tarda un poco en cargar; mientras, se vería la página con el tema claro. Un script corto dentro de `index.html` se ejecuta antes de pintar nada y pone el tema recordado.
- **Botones de radio con `<fieldset>` y `<legend>`.** Los radios con el mismo `name` forman un grupo en el que solo uno puede estar elegido, y se cambia con las flechas del teclado. El `<fieldset>` los agrupa y su `<legend>` es el nombre del grupo para el lector de pantalla («Tema, grupo»).

### Pruebas

- **Un `matchMedia` de mentira.** El navegador de las pruebas (jsdom) no tiene `matchMedia`. La prueba pone uno propio con `vi.stubGlobal` que contesta «claro» u «oscuro» y puede simular que el sistema cambia, avisando a quien escucha.
- **Simular que `localStorage` falla.** `vi.spyOn(Storage.prototype, "getItem")` cambia el método de verdad por uno que lanza un error, para comprobar que la app sigue funcionando. `vi.restoreAllMocks()` lo devuelve a su sitio.
- **Limpiar entre pruebas.** Lo guardado en `localStorage` y el `data-tema` de `<html>` seguirían de una prueba a la siguiente, así que `preparar.ts` los borra después de cada una, como ya hacía con la dirección.
- **El aviso de error es un `alert`.** Los avisos de Deshacer son `status` (se leen cuando el lector termina lo que estaba diciendo). Los de error son `alert` (se leen al momento). Por eso la prueba lo busca con `findByRole("alert")`.

## Fase 12C — Idioma español o inglés

- **Traducir = otro archivo con las mismas claves.** El código pide `t("tareas.anadir")` y no sabe en qué idioma está. `es.json` dice «Añadir tarea» y `en.json` «Add a task». Cambiar de idioma es decirle a i18next qué archivo usar (`i18n.changeLanguage("en")`).
- **Una prueba que vigila los archivos, no la pantalla.** `traducciones.test.ts` convierte los dos archivos en listas planas de claves («tareas.anadir»…) y las compara. También comprueba que cada texto tenga los mismos huecos (`{{nombre}}`): si en inglés faltara uno, se vería el texto sin el nombre de la lista.
- **Plurales.** `_one` y `_other` son las formas de singular y plural, y i18next elige según `count`. `_zero` es una forma extra para el 0 («nada para hoy») que sirve en cualquier idioma. Otros idiomas tienen más formas (el ruso, el árabe); por eso se separan así y no con un `if`.
- **`navigator.languages`.** El navegador da la lista de idiomas que prefieres, en orden (`["ca-ES", "es-ES", "en"]`). Se usa el primero que la app sabe hablar, sin mirar el país: «es-MX» también es español.
- **`<html lang>`.** Le dice al lector de pantalla con qué voz leer (una voz española leyendo inglés suena mal) y al navegador cómo partir las palabras. Por eso los nombres «Español» y «English» llevan también su propio `lang`.
- **Dependencias circulares.** `i18n.ts` necesita `idioma.ts` (para saber con qué idioma empezar). Si `idioma.ts` importara también `i18n.ts`, cada uno esperaría al otro al cargar. Para evitarlo, `useIdioma` usa el i18n que le da `useTranslation()` en vez de importarlo.
- **`useRef` para hacer algo una sola vez.** `useCompletarAjustes` guarda en un `useRef` que ya ha enviado el idioma. Un `useRef` sobrevive a cada repintado (y al doble efecto de StrictMode en desarrollo), así que el `PATCH` no se envía dos veces.
- **Un componente para cualquier tipo: `<T extends string>`.** `GrupoOpciones` sirve para el tema y para el idioma. La `T` es «un tipo que se decide al usarlo»: con los temas es `Tema`, con los idiomas es `Idioma`, y TypeScript comprueba que `elegida` y `onElegir` coinciden con las opciones.
- **Pruebas lentas con todas a la vez.** Cada prueba tiene 5 segundos como máximo. Con todas en marcha a la vez, el ordenador va más cargado y alguna larga puede pasarse (le pasó una vez a una de la vista de día). Sola, o al repetir la tanda, pasa. Si pasara a menudo, habría que darle más tiempo o hacerla más corta.

## Fase 12D — Zona horaria

- **Lo que cambia y lo que no.** Cambiar la zona no mueve ninguna tarea: una tarea del viernes sigue siendo del viernes. Lo que cambia es qué día es *hoy*. En Auckland ya es lunes cuando en Madrid aún es domingo por la noche, así que allí una tarea del domingo ya está vencida.
- **Un dato fuera de React que avisa al cambiar.** La zona vive en una variable de `zona.ts`, no en un estado de React, porque la lee el reloj, que también está fuera de React. Para que la pantalla se entere, `ponerZonaHoraria` avisa a una lista de «oyentes» (`alCambiarZona`), como hace el propio reloj cada 15 segundos. El reloj se apunta a esa lista, y React vuelve a pintar a quien usa `useAhora`.
- **Reexportar.** `export { zonaHoraria } from "./zona"` en `fechas.ts`: la función se mudó a `zona.ts`, pero quien la importaba desde `fechas.ts` (dos pruebas) sigue funcionando sin cambiar nada.
- **`Intl.supportedValuesOf("timeZone")`.** El navegador da la lista de zonas que conoce (unas 420). No trae «UTC», porque la considera un alias; por eso se añade a mano.
- **El desfase («GMT+01:00»).** `Intl.DateTimeFormat` con `timeZoneName: "longOffset"` dice cuánto se separa una zona de UTC en un momento dado. Depende del momento: Madrid es +01:00 en invierno y +02:00 en verano. Cada navegador lo escribe a su manera para UTC («GMT» o «GMT+00:00»), así que la app lo deja siempre igual.
- **`useMemo`: no repetir un cálculo caro.** Calcular el nombre y el desfase de 420 zonas en cada pintada es mucho trabajo para nada. `useMemo` guarda el resultado y solo lo recalcula cuando cambia lo que se le dice (la zona elegida, la del dispositivo o el día).
- **Fingir la hora en las pruebas.** `vi.useFakeTimers({ toFake: ["Date"] })` y `vi.setSystemTime(...)` hacen que `new Date()` devuelva el momento que quiera la prueba. Solo se finge la fecha, no los temporizadores, para que `userEvent` y `waitFor` sigan funcionando con normalidad.
- **Comprobar dos listas que tienen que coincidir.** El desplegable usa la lista de zonas del navegador, y el servidor valida con la suya (`zoneinfo`). Si una zona estuviera en la primera y no en la segunda, al elegirla saldría un error. Un script pasó las 419 zonas del navegador al backend: las conoce todas.

## Fase 12E — Dispositivos conectados

- **Cerrar la sesión de otro dispositivo = borrar su fila.** La cookie del móvil lleva un código, y el servidor solo deja pasar si la huella de ese código está en la tabla `sesiones`. Al borrar la fila, el código deja de valer, sin tocar el móvil. Este es el motivo por el que, en la fase 2, las sesiones se guardaron en la base de datos y no en un token JWT (decisión 3): un JWT vale hasta que caduca y no se puede «des-firmar».
- **El User-Agent.** Es el texto con el que el navegador se presenta en cada petición («Mozilla/5.0 (Windows NT 10.0…) Chrome/142…»). Por motivos históricos, todos dicen ser varios a la vez (Edge dice «Chrome» y «Safari»), así que para reconocerlos se busca primero lo que es solo de cada uno. Lo envía el navegador, y cualquiera puede escribir lo que quiera: sirve para poner un nombre, nunca para decidir si alguien puede entrar.
- **Expresiones regulares (`RegExp`).** `/\bEdg(A|iOS)?\//` es un patrón de texto: `\b` es «aquí empieza una palabra», `(A|iOS)?` es «quizá A o iOS» y `\/` es una barra. `.test(texto)` dice si el texto contiene el patrón.
- **El orden de las rutas importa.** `DELETE /api/sessions/others` va antes que `DELETE /api/sessions/{id}`. FastAPI prueba las direcciones de arriba abajo; si `{id}` fuera primero, intentaría leer «others» como un UUID y respondería 422.
- **Una dependencia que da algo útil.** El portero (`requerir_sesion`) no solo deja pasar o no: devuelve la sesión de quien pregunta. Las rutas de dispositivos la piden (`SesionActual`) para saber cuál es «este» y no cerrarlo por error.
- **Una pieza común para dos mutaciones.** `useCerrar` (en `api/dispositivos.ts`) hace el cambio optimista, el Reintentar y la recarga. Cerrar uno y cerrar los demás solo dicen qué petición envían y qué dispositivos quedan.
- **Sin Deshacer, pero con confirmación.** Cerrar una sesión no se puede deshacer (habría que volver a entrar en ese dispositivo). Cerrar uno es un solo clic; cerrar varios a la vez pide confirmar, diciendo cuántos son.
- **Dos navegadores de mentira en una prueba.** En pytest, cada `TestClient` guarda sus propias cookies, como un navegador. Con dos («ordenador» y «móvil») se comprueba que, al cerrar el móvil desde el ordenador, el móvil recibe un 401 y el ordenador sigue dentro.
- **Probar sin estropear tus datos.** La prueba con peticiones reales usó dos sesiones temporales y las borró al acabar. «Cerrar las demás» no se probó así a propósito: habría cerrado también tus sesiones de verdad del ordenador y del móvil. Ese caso lo cubren las pruebas automáticas.

## Cambio de planes: sin importar ni exportar (30 de noviembre de 2026)

- **Quitar algo del proyecto también es una decisión que se apunta.** La fase 13 no se borra sin más: en el spec pasa a «Fuera del proyecto», en el plan y en `todo.md` queda marcada como descartada, y en `ARQUITECTURA.md` es la decisión 37. Así, dentro de unos meses se sabe que no se olvidó, sino que se decidió no hacerla, y cuándo.
- **No renumerar.** Las fases 14 y 15 conservan su número, porque los documentos y comentarios del código las nombran («sin conexión, fase 14»). Cambiar los números obligaría a revisar todas esas referencias, y alguna se quedaría mal.
- **Buscar todas las huellas.** Una búsqueda por «importar», «exportar», «Takeout» y «fase 13» encontró menciones en el spec, el plan, la arquitectura y algunos comentarios del código. Se quitaron de lo que describe cómo es la app ahora. Lo que cuenta la historia (las decisiones de fases pasadas, este archivo) se deja como estaba.
- **Lo que se queda:** `tzdata` y la zona horaria siguen haciendo falta, para comprobar las zonas y saber qué día es hoy. La columna `origen_google` nunca llegó a crearse, así que no hace falta ninguna migración.

## Fase 14A — Tareas en el móvil

- **Diseño adaptable con `@media`.** `@media (max-width: 767px) { … }` es un bloque de CSS que solo cuenta cuando la pantalla mide menos de 768 px. Así la misma app se ve de dos maneras sin tener dos apps: dentro del bloque solo va lo que cambia (columnas casi a todo el ancho, la cabecera de la columna en una fila…).
- **Preguntar lo mismo desde JavaScript: `matchMedia`.** Hay cosas que el CSS no puede hacer, como no pintar el panel o no dejar arrastrar las columnas. `window.matchMedia("(max-width: 767px)")` hace la misma pregunta que el `@media` y avisa con un evento `change` cuando la respuesta cambia (al girar el móvil). `useEsMovil()` se suscribe con `useSyncExternalStore`, igual que el reloj de la app.
- **Deslizar sin librería: `scroll-snap`.** Una fila con desplazamiento horizontal ya se desliza con el dedo. `scroll-snap-type: x mandatory` en la fila y `scroll-snap-align: start` en cada columna hacen que, al soltar, el navegador la "encaje" en su sitio. `scroll-snap-stop: always` obliga a parar en cada una. Es del navegador: suave, rápido y sin código de gestos.
- **Saber qué se ve: una cuenta.** La fila se ha desplazado `scrollLeft` píxeles; de una columna a la siguiente hay un "paso". Columna que se ve = `scrollLeft / paso`, redondeado. Es una función pura (`columnaActual`), así que se prueba con números, sin navegador.
- **`100dvh`.** En el móvil, `100vh` es el alto de la pantalla *sin* la barra del navegador, y la parte de abajo queda tapada. `dvh` ("alto dinámico") es lo que se ve de verdad en cada momento.
- **Un menú es una ventana.** El panel del móvil tapa la pantalla, así que se comporta como `Confirmacion`: `role="dialog"`, Escape y tocar fuera lo cierran, el foco empieza dentro (en la X), Tab no sale de él y al cerrarlo vuelve a ☰. Sin eso, con el teclado o el lector de pantalla te quedarías "detrás" del menú.
- **El mismo componente, dos papeles.** `PanelIzquierdo` es el panel fijo del ordenador o, si recibe `onCerrarMenu`, el menú del móvil. No hay que mantener dos paneles: las listas, los contadores y los botones son los mismos.
- **Esconder para la vista pero no para el oído.** En el móvil el nombre de la lista ya está arriba, así que en la columna se esconde con el truco de `.solo-lector` (1 px y recortado) y no con `display: none`: el lector de pantalla sigue sabiendo cómo se llama cada columna.
- **`:has()` en CSS: "el que contiene a…".** `.columna__cabecera:has(.columna__renombrar)` es la cabecera mientras dentro está el campo del nombre. Así el CSS esconde el resumen mientras cambias el nombre, sin una clase más en el código.
- **Botones para el dedo.** Los botones de icono del móvil miden 44 × 44 px, lo mínimo recomendado para acertar con el dedo, aunque el icono sea más pequeño.
- **Probar el móvil sin móvil.** En las pruebas, `vi.stubGlobal("matchMedia", …)` hace creer a la app que la pantalla es estrecha. Lo que no se puede probar así (deslizar de verdad, que la columna encaje) se prueba a mano con Chrome en modo dispositivo y, al final, en el móvil.

## Fase 14B — Calendario, Favoritas y Ajustes en el móvil

- **Una tabla no tiene por qué verse como tabla.** La semana sigue siendo un `<table>` (el lector de pantalla sabe que cada casilla es un día), pero en el móvil el CSS pone `display: block` a la tabla y a sus filas, y `display: grid` a cada casilla. Así las siete casillas quedan una debajo de otra, sin tocar el HTML.
- **La especificidad: qué regla de CSS gana.** Si dos reglas dicen cosas distintas, gana la más "específica", no la última. `.mes tbody tr:first-child td:last-child` (una clase, dos pseudoclases, tres etiquetas) pesa más que `.mes--semana .dia` (dos clases). Por eso las esquinas del mes seguían mandando en la semana. Se arregló escribiendo un selector que pese más (`.mes.mes--semana tbody tr .dia`), no con `!important`.
- **Un caso límite en una cuenta.** `repartirDia(tareas, 0)` hacía `slice(0, -1)`, que en JavaScript significa "todas menos la última": habría enseñado una etiqueta de más. Un número negativo en `slice` cuenta desde el final. Con `Math.max(caben - 1, 0)` no baja de cero.
- **Devolver el foco.** Al cerrar una ventana, el foco tiene que volver a lo que la abrió; si no, se queda en "ninguna parte" y con el teclado hay que empezar desde arriba. Antes de cerrar el día, se busca su botón en la rejilla (`.dia--abierto .dia__numero`) y, al cerrarlo, se le da el foco.
- **No cerrar dos cosas con una tecla.** Un Escape en un menú ⋮ dentro del día "sube" también hasta el día (los eventos burbujean). El menú lo marca con `preventDefault()`, y el día mira `evento.defaultPrevented` para no cerrarse también.
- **Probar en un navegador de verdad, desde Docker.** Edge no se dejaba manejar desde un script en este Windows, así que la prueba se hizo con un contenedor desechable con Chromium y `puppeteer-core`, en la misma red de Docker que la app. Hubo que entrar por la IP del contenedor del frontend (Vite rechaza nombres como `frontend`, por seguridad) y con una sesión temporal creada a mano en la base de datos, que se borró al acabar.
- **Simular el dedo.** El "gesto de desplazamiento" que ofrece Chrome a los scripts no movía nada en el modo sin ventana, y parecía que deslizar no funcionaba. Con eventos de dedo uno a uno (`touchStart`, `touchMove`, `touchEnd`) la columna pasó y encajó bien. Antes de dar algo por roto, hay que comprobar que la prueba prueba lo que creemos.

## Fase 14C — Instalable

- **Qué hace falta para que Chrome diga «Instalar app».** Tres cosas: HTTPS, un **manifiesto** (un JSON con el nombre, los iconos, los colores y cómo se abre) y un **service worker**. No hace falta ninguna tienda de aplicaciones: la "app" es la misma web, en su propia ventana.
- **El service worker** es un pequeño programa que el navegador deja instalado aparte de la página. Se pone en medio de las peticiones: puede responderlas él, con archivos que guardó antes, sin ir a la red. Así la app abre aunque no haya conexión. Solo funciona con HTTPS (o `localhost`), porque algo que se mete en medio de las peticiones tiene que venir de quien dice ser.
- **Precaché.** Al instalarse, el service worker descarga y guarda una lista cerrada de archivos (la "precaché"): los que genera la compilación, cada uno con su huella. Si un archivo cambia, cambia su huella y se vuelve a descargar.
- **Los datos no van ahí.** `/api` queda fuera de la caché del service worker: los datos caducan, dependen de la sesión y, si se guardaran ahí, la app podría enseñar tareas viejas como si fueran de ahora. De los datos se encarga TanStack Query (14D).
- **Versiones: instalar no es activar.** Cuando `sw.js` cambia en el servidor, el navegador instala el nuevo, pero lo deja **esperando** mientras la versión vieja siga abierta. Si lo activara solo, la página tendría el JS viejo y el service worker el nuevo, mezclados. Por eso el aviso «Actualizar»: activa el nuevo y recarga, todo a la vez.
- **Iconos maskable.** Android recorta los iconos en círculo, en "squircle" o en lo que diga el fabricante. Un icono *maskable* rellena todo el cuadrado y deja un margen de seguridad para que el recorte no se coma el dibujo. Por eso hay dos: el normal, con esquinas redondas, y el maskable, verde de borde a borde.
- **Una herramienta sin instalarla: `npx`.** El generador de iconos necesita `sharp`, una librería pesada para tratar imágenes. Como solo se usa una vez, se lanzó con `npx --yes @vite-pwa/assets-generator@2.0.0`, que la descarga, la usa y no la añade al proyecto. Los PNG resultantes van al repositorio.
- **Dependencia de desarrollo.** `vite-plugin-pwa` va en `devDependencies`: solo se usa al compilar. Arrastra muchas librerías (Workbox, Babel…), por eso el `package-lock.json` crece tanto. npm avisa de 4 vulnerabilidades moderadas en `glob` y `minimatch`, que solo se usan al compilar para buscar archivos del propio proyecto; no llegan ni al navegador ni al servidor. El "arreglo" de npm bajaría el plugin a una versión antigua, así que se dejan apuntadas.
- **Módulos virtuales.** `virtual:pwa-register/react` no es un archivo: lo inventa el plugin al compilar. En las pruebas no hay plugin que lo invente ni service worker, así que un `alias` lo cambia por uno de mentira (`pruebas/registroFalso.ts`).
- **Probar la producción en local.** La imagen de Caddy se construyó y se arrancó en la red de Docker de desarrollo, con `DOMINIO=:80` (HTTP, sin certificado), y se probó con Chromium desde otro contenedor. Para que Chromium acepte el service worker en HTTP, se le dijo que tratara esa dirección como segura (`--unsafely-treat-insecure-origin-as-secure`). Para simular una versión nueva bastó con añadir una línea a `sw.js` dentro del contenedor: cualquier byte distinto cuenta como versión nueva.
- **PowerShell y las comillas.** PowerShell 5.1 se come las comillas dobles de dentro al pasárselas a un programa como `docker`, y el comando no hizo nada sin dar error. Desde Bash funcionó. Antes de dar algo por roto, hay que comprobar que la prueba hizo lo que creemos.

## Fase 14D — Sin conexión y servidor inaccesible

- **Dos cachés distintas.** El service worker (14C) guarda los *archivos* de la app: así abre sin red. Los *datos* los guarda TanStack Query en IndexedDB, una pequeña base de datos del navegador. Se separan porque los datos cambian, caducan y son de una sesión; los archivos, no.
- **Persistir = hacer una foto y revelarla después.** "Deshidratar" (`dehydrate`) es convertir la caché en un objeto que se puede guardar como texto; "hidratar" (`hydrate`), meterlo de vuelta en la caché al abrir la app. `PersistQueryClientProvider` hace las dos cosas: recupera al empezar y guarda con cada cambio.
- **«Sin conexión» no es solo «sin red».** `navigator.onLine` solo dice si el aparato tiene red. Con wifi pero sin internet, o con el VPS caído, dice que sí. Por eso la app mira también si la última petición llegó al servidor: si `fetch` falla, o si la puerta (Caddy) responde 502, 503 o 504, que es su forma de decir "detrás de mí no hay nadie".
- **Un 500 sí es conexión.** Un error del backend (500), un 401 o un 404 son respuestas: el servidor está ahí. Solo cuenta como "sin conexión" lo que no llega.
- **Un `<fieldset disabled>`** desactiva de una vez todos los botones, campos y desplegables que lleva dentro, también los de componentes hijos. Con `display: contents`, además, no cambia la colocación de lo que hay dentro.
- **El fallo más difícil: un número demasiado grande.** `gcTime` dice cuánto se queda en memoria una consulta que nadie mira. Se puso en 30 días, igual que la copia. Pero TanStack lo cuenta con `setTimeout`, y `setTimeout` solo admite hasta 2.147.483.647 ms (unos 24,8 días: el número más grande que cabe en 32 bits con signo). Con más, **no espera nada**: se cumple al momento. Lo recuperado de la copia se tiraba nada más llegar y, sin conexión, no se veía nada. Las pruebas automáticas no lo vieron porque no recuperaban ninguna copia; ahora hay una que lo reproduce con relojes de mentira.
- **Cómo se encontró.** Primero se miró qué había en la copia (estaba bien) y después en qué orden pasaban las cosas, con un "chivato" que el navegador ejecuta antes que la app (`evaluateOnNewDocument`): se leía la copia y, 40 ms después, salía «No se puede conectar». Al final, con una compilación provisional que dejaba ver la caché desde la consola, se vio que tras recuperarla la caché estaba vacía. Ahí estaba la pista: algo la tiraba.
- **Otro fallo: la copia se vaciaba sola.** Al abrir sin red, TanStack creía que había red (solo se entera de los cambios, no mira cómo está al empezar), lo pedía todo, todo fallaba y cada consulta quedaba en estado "error", aunque conservaba sus datos. La copia solo guardaba las de estado "éxito", así que se guardaba vacía. Ahora se guarda todo lo que tenga datos, y TanStack empieza sabiendo si hay red.
- **El ancho también importa sin conexión.** En el móvil, el panel (que pide las favoritas para su contador) solo existe con el menú abierto. Sin abrirlo nunca con red, las favoritas no entraban en la copia. Por eso se piden siempre desde la pantalla principal.
- **Probar con la imagen de producción, no con el servidor de desarrollo.** El service worker solo existe en la compilación de producción, así que sin conexión solo se puede probar ahí. En desarrollo, la app ni siquiera abriría sin red.

## Fase 15A — Pruebas en un navegador real (Playwright)

- **Pruebas de extremo a extremo (*end-to-end*, "e2e").** Vitest prueba piezas sueltas en un navegador de mentira (jsdom); pytest, el backend solo. Una prueba de extremo a extremo hace lo que harías tú: abre un navegador de verdad, entra en la app compilada, pulsa botones y mira la pantalla. Pasa por todo a la vez: React, Caddy, FastAPI y PostgreSQL. Son más lentas, así que se guardan para los recorridos importantes.
- **Playwright** es la herramienta que maneja el navegador. Trae su propio Chromium (también Firefox y WebKit), espera solo a que las cosas aparezcan (no hacen falta pausas) y, cuando algo falla, guarda una captura, un vídeo y una **traza**: la grabación paso a paso de la prueba, con la página tal como estaba en cada momento.
- **Un mundo de pruebas desechable.** `compose.e2e.yml` levanta su propia base de datos, su backend y la app de producción, con otro nombre de proyecto (`privatetasks-e2e`): otra red y otros contenedores. La base de datos vive en **tmpfs** (en la memoria RAM), así que al pararla desaparece. `down -v` lo recoge todo, y tus datos de desarrollo no se tocan nunca.
- **La imagen de Docker y la librería, la misma versión.** La imagen oficial `mcr.microsoft.com/playwright:v1.65.1-noble` trae los navegadores que espera `@playwright/test` 1.65.1. Si las versiones no coinciden, Playwright busca un navegador que no está. Por eso las dos van fijadas a mano.
- **`$$` en Docker Compose.** El hash de la contraseña lleva `$`, y Compose cree que `$algo` es una variable. Dentro del YAML se escribe `$$` y Compose lo deja en un solo `$`.
- **`entrypoint` y `command`.** El `entrypoint` es lo que se ejecuta siempre (aquí, `npm ci`) y el `command` es lo que va después, y se puede cambiar al lanzar: `run --rm e2e npx playwright test pruebas/sesion.spec.ts`. El truco `exec "$@"` ejecuta la orden que llegue.
- **`healthcheck` y `depends_on`.** Docker pregunta cada 2 segundos a `/api/health` si el backend contesta. Las pruebas no empiezan hasta que dice que sí; si no, la primera prueba se encontraría con un backend que aún está haciendo las migraciones.
- **Iniciar sesión una vez: `storageState`.** Un paso previo (`preparar.setup.ts`) entra por la API y guarda la cookie en un archivo. Las pruebas empiezan con esa cookie puesta, sin pasar por la pantalla de inicio. Las que prueban justo esa pantalla dicen `test.use({ storageState: SIN_SESION })`.
- **Cada prueba empieza igual.** Antes de probar, `vaciarCuenta` borra las listas con la propia API de la app. Así no hizo falta añadir al backend ninguna dirección "solo para pruebas", que sería una puerta más en producción.
- **Buscar como una persona: `getByRole` y `getByLabel`.** `getByRole("button", { name: "Entrar" })` busca un botón que se llame «Entrar», como lo encontraría un lector de pantalla. No depende de las clases de CSS, así que cambiar el diseño no rompe las pruebas; y si un botón no tiene nombre accesible, la prueba no lo encuentra: también vigila la accesibilidad.
- **Escritorio y móvil con las mismas pruebas.** Dos "proyectos" en `playwright.config.ts`: uno de 1280 × 800 y otro como un Pixel 7 (412 px, dedo en vez de ratón). Cada prueba se ejecuta en los dos. Cuando cambia algo (en el móvil «Cerrar sesión» está dentro del menú ☰), la prueba lo pregunta con `isMobile`.
- **Una a una.** Comparten usuario y base de datos: si fueran a la vez, una podría borrar las listas de otra en medio. `workers: 1`.
- **Una prueba también hay que verla fallar.** Que salga todo verde a la primera no demuestra nada. Se cambió a propósito el texto esperado: la prueba falló, dijo qué buscaba y guardó la captura, que enseñaba la pantalla real. Después se dejó como estaba.
- **El bloqueo por intentos también cuenta en las pruebas.** La prueba de la contraseña incorrecta falla un inicio de sesión en cada proyecto. Con 5 fallos en un minuto, el backend bloquea: lanzar las pruebas tres veces seguidas sin `down -v` las haría fallar. Es el propio bloqueo funcionando.
- **Ver una traza necesita un servidor.** El informe HTML se abre desde el disco, pero el visor de trazas necesita que lo sirva alguien: `show-report` desde el contenedor, publicando el puerto 9323.

## Fase 15B — Los recorridos principales

- **Preparar por la API, probar por la pantalla.** Si una prueba trata de deshacer una tarea completada, crear la lista y las tareas a mano por la pantalla solo la haría más lenta y más frágil. Se crean por la API (`crearLista`, `crearTarea`) y solo lo que se prueba se hace pulsando, como lo harías tú.
- **El papel exacto importa.** La confirmación de borrar una lista no es un `dialog` sino un `alertdialog`: una ventana que pide confirmar algo serio y que el lector de pantalla anuncia con más urgencia. La prueba buscaba un `dialog` y no lo encontraba. La app estaba bien; la prueba, mal. El resumen accesible de la página que guarda Playwright al fallar (`error-context.md`) lo dijo en una línea.
- **`getByLabel` busca trozos de texto.** `getByLabel("Lista")` también encontraba los botones «Abrir «Examen», de la lista «Universidad»», porque «lista» está dentro. Con `{ exact: true }` solo vale el nombre entero.
- **Comprobar lo que hay, no lo que crees que hay.** La prueba esperaba «09:00» y la app pone «9:00». Antes de cambiar la app para que encaje con la prueba, hay que preguntarse qué es lo correcto: aquí, la app.
- **Reloj falso: `page.clock`.** Dos formas de usarlo. `setFixedTime` hace que la página crea que siempre es el 18 de noviembre de 2026 a las 8:00: el calendario sale igual se lance el día que se lance. `install` + `fastForward(4000)` adelanta los temporizadores de la página: el aviso de 5 segundos se comprueba sin esperar 5 segundos de verdad, y sin que un ordenador lento cambie el resultado. Al servidor no le afecta: las fechas de las tareas son texto.
- **Arrastrar con el teclado es lo más fiable.** dnd-kit mueve las cosas en el siguiente fotograma, así que entre tecla y tecla hay una pausa de 100 ms. El ratón también se prueba, moviéndolo poco a poco (`steps`), porque dnd-kit no empieza a arrastrar hasta los 5 px.
- **El dedo, por la puerta de atrás: CDP.** Playwright sabe tocar, pero no arrastrar el dedo. Chromium tiene un "protocolo de depuración" (CDP, el mismo que usan sus herramientas de desarrollo) que acepta eventos de dedo uno a uno: apoyar, mover y levantar. Con eso se desliza entre listas de verdad, y la prueba comprueba que el título de arriba cambia. Lo que no se simula bien es la pulsación larga para arrastrar una tarea: eso queda para probar a mano.
- **Saltar una prueba a propósito: `test.skip`.** El ratón no existe en el móvil y lo del menú ☰ no existe en el ordenador. `test.skip(condición, "por qué")` la marca como saltada, con su motivo, en vez de hacerla pasar sin probar nada.
- **Pruebas que fallan solo a veces ("flaky").** Son las peores: hacen dudar de todas. Por eso, al terminar, se lanzaron todas dos veces seguidas desde cero, y se esperan las cosas por lo que se ve (`toHaveText`, `toBeVisible`), no con pausas fijas "por si acaso". La única pausa fija es la de 100 ms entre tecla y tecla al arrastrar, porque dnd-kit necesita un fotograma para mover las cosas; el resultado se sigue comprobando por lo que se ve.

## Fase 15C — Repaso de «Qué pasa cuando algo falla» y de las reglas

- **Una tabla para saber qué vigila cada regla.** Se recorrió cada fila de los apartados 2 y 5 del spec buscando sus pruebas entre las de pytest, Vitest y Playwright (`ARQUITECTURA.md`, apartado 9). Todas tenían al menos una. Lo que faltaba era probar los fallos con la app entera: Vitest los probaba con un servidor de mentira.
- **Provocar fallos a propósito.** `page.route("**/api/tasks/*", …)` hace que Playwright conteste en lugar del servidor: un 500 al guardar (el servidor falla) o un 503 en todo (la puerta dice que detrás no hay nadie). `page.unroute` lo quita, como si el servidor se recuperara. `context.setOffline(true)` es el modo avión.
- **Cerrar una sesión "desde otro dispositivo".** Para simular una sesión caducada, la prueba abre un segundo cliente (`playwright.request.newContext`), entra con él y cierra la sesión del navegador con `DELETE /api/sessions/{id}`. El navegador sigue con su cookie, pero en el servidor ya no vale: como si hubiera caducado.
- **Esperar a lo que importa, no a un tiempo.** La copia de las tareas se guarda en IndexedDB como mucho una vez por segundo. En vez de esperar "un par de segundos", la prueba pregunta una y otra vez (`expect.poll`) hasta que la copia tiene la tarea dentro.
- **Las pruebas también tienen fallos.** La prueba de "sin conexión" falló porque en el navegador de las pruebas no había service worker. Playwright usa sin ventana una versión ligera de Chromium que no hace caso a la opción que trata `http://web` como seguro. Eso significa que en la 15A y la 15B se estaba probando sin service worker, aunque el comentario decía lo contrario. Con `channel: "chromium"` (el Chromium completo) se prueba como en el móvil. Cuesta el doble de tiempo, pero prueba lo de verdad.
- **Contexto seguro (`isSecureContext`).** Algunas funciones del navegador (service worker, cámara, portapapeles…) solo existen en páginas "seguras": HTTPS o `localhost`. Para averiguar qué pasaba bastó una prueba de una línea que imprimía `window.isSecureContext` y `"serviceWorker" in navigator`.
- **Cambiar lo de detrás de `#` no recarga.** `page.goto("/#favoritas")` desde `/` solo cambia el "ancla": la página sigue abierta con lo que tenía en memoria. Si los datos han cambiado por detrás (por la API, o en otro dispositivo), la app no lo sabe hasta que vuelve a pedirlos, por ejemplo al volver a la pestaña o al recargar.
- **No todo cabe en una prueba de navegador.** «Demasiados intentos» bloquea la IP un minuto. Como todas las pruebas de Playwright salen de la misma IP, esa prueba bloquearía a las siguientes. Se queda en pytest y Vitest, y la tabla dice por qué.

## Fase 15D — README, capturas y licencia

- **Las capturas también se programan.** Hacerlas a mano obliga a preparar datos, ocultar los tuyos y repetirlo todo cuando cambia el diseño. `capturas.spec.ts` crea datos inventados por la API, fija el reloj y saca las 8 imágenes en 16 segundos. Usa Playwright, pero no comprueba nada: por eso va con su propia configuración (`playwright.capturas.config.ts`) y no se lanza con las pruebas.
- **Mirar lo que sale.** La primera tanda tenía tres fallos que ninguna prueba habría visto: el calendario en tema oscuro (la página no se recargó al cambiar el ajuste), demasiadas tareas vencidas en rojo y un asa ⠿ a la vista porque el clic fue a parar a ella. Una captura hay que mirarla.
- **Un README para quien no conoce el proyecto.** Lo primero, qué es y por qué (privacidad); luego cómo se ve; después cómo probarlo y cómo instalarlo, con los comandos completos. Lo que todavía no está probado (Ubuntu limpio) se dice claramente, en vez de prometerlo.
- **Dos idiomas, dos archivos.** GitHub enseña `README.md` en la portada; por eso va en inglés, que lo lee más gente. `README.es.md` lleva lo mismo en español, con capturas en español, y cada uno enlaza al otro.
- **`--no-deps`.** `docker compose run backend` arranca también lo que el backend necesita: la base de datos. Si la base de datos se creara con la contraseña de ejemplo del `.env`, cambiarla después no serviría (solo se usa al crearla). Con `--no-deps` solo arranca el backend, lo justo para generar el hash.
- **Licencia MIT.** Sin licencia, el código publicado no se puede usar legalmente aunque se vea: por defecto, todos los derechos son del autor. La MIT deja hacer casi cualquier cosa con él, siempre que se conserve el aviso de copyright, y deja claro que se entrega "tal cual", sin garantías.
- **Lo que git guarda además del código.** Cada commit lleva el nombre y el correo de quien lo hizo. Al hacer público el repositorio, también se ve eso. Por eso el repaso no se queda en los archivos: también mira el historial (`git log --all -p`) en busca de `.env`, contraseñas, correos e IP.

## Fase 15E — Retoques tras usar la app

- **«Pulsar» son tres cosas.** Al tocar la pantalla hay un `pointerdown` (apoyar), un `pointerup` (soltar) y, si no te has movido, un `click`. Plegar la tarea con el primero la cerraría también al deslizar. Con el clic, deslizar y arrastrar no cuentan.
- **Los portales y los eventos de React.** La ventana «Fecha y hora» se pinta en `<body>` con un portal, así que en el HTML está fuera de la tarea. Pero los eventos de React suben por los *componentes*, no por el HTML: un `onPointerDown` en la tarea también recibe lo que se pulsa en su ventana. Gracias a eso se sabe que no es «fuera».
- **Actualizar el estado con una función.** `setAbierta((actual) => (actual === id ? null : actual))` recibe el valor de ese momento, no el de cuando se pintó la pantalla. Hace falta cuando un mismo clic cambia el estado dos veces: abrir una tarea y plegar la otra.
- **`useImperativeHandle`.** Lo normal en React es que el padre mande datos al hijo. A veces el padre necesita pedirle algo («pliégate»), y el hijo es quien sabe cómo. Con `ref` y `useImperativeHandle`, el hijo ofrece justo esa función y nada más.
- **Un cuadro que encoge puede robarte un clic.** Al pulsar un botón, el cuadro de texto pierde el foco *antes* de que sueltes el dedo. Si en ese instante encoge, el botón se mueve y el clic cae en otro sitio. Por eso las líneas vacías se quitan del cuadro 300 ms después.
- **Mirar lo que sale, otra vez.** Las pruebas pasaban, pero en la captura los botones nuevos ocupaban hasta 4 líneas. Un `margin-right` negativo deja que la fila use el hueco de debajo de la estrella y el ⋮: ahora son dos.

### Detrás del Caddy del VPS (`docker-compose.vps.yml`)

- **Redes de Docker.** Un contenedor solo habla con los de su misma red. `privatetasks_web` está en dos, como una puerta entre dos salas: `proxy_net` (la de tu Caddy) y la interna. La base de datos y el backend solo están en la interna, así que ni internet ni las otras apps del VPS llegan a ellos. `external: true` quiere decir «esta red ya existe: no la crees ni la borres».
- **Nombres en una red compartida.** En una red, Docker deja buscar un contenedor por su nombre y por el de su servicio. En `proxy_net` hay contenedores de otras apps, y dos podrían llamarse `web`. Por eso todo lleva el prefijo `privatetasks_`.
- **De quién fiarse para saber la IP.** Detrás de un proxy, todas las visitas llegan con la IP del proxy. Cada pieza se cree la cabecera `X-Forwarded-For` solo si se la manda la pieza de delante: el Caddy de la app, si llega desde una red privada; el backend, si llega desde la red interna. Tu Caddy no se fía del navegador: cambia lo que este escriba.
- **Uvicorn también decide.** Aunque la app ya tenía su filtro, Uvicorn se fía por defecto de `127.0.0.1`. Una prueba desde dentro del backend se creyó una IP inventada. Con `--forwarded-allow-ips` se fía solo de la red interna.
- **Probar con IP privadas engaña.** En mi ordenador, el navegador también tiene una IP privada, y el Caddy de la app la tomó por otro proxy. Para probarlo como en el VPS, envié desde dentro de `proxy_net` lo mismo que mandará tu Caddy con una IP pública.
- **«Listo» no es lo mismo que «listo de verdad».** La primera vez, PostgreSQL arranca una versión provisional para crear la base de datos, y `pg_isready` ya decía que estaba lista. El backend entraba y encontraba la puerta cerrada. Preguntando por la red (`-h 127.0.0.1`) solo contesta la definitiva. `start_period` da un margen al arrancar: durante ese tiempo, los fallos no cuentan.
- **`depends_on` solo vale para `docker compose up`.** Al reiniciar el servidor, Docker arranca todos los contenedores a la vez. Lo que salva ese caso es `restart: unless-stopped`: el backend falla, Docker lo reintenta y a la tercera entra.
- **Una base de datos a medias.** Si se corta el primer arranque, la carpeta de datos queda incompleta y PostgreSQL no lo repite (`no pg_hba.conf entry`). Sin datos todavía, se arregla borrando la carpeta y arrancando de nuevo.
- **Carpetas en vez de volúmenes.** `./data/postgres:/var/lib/postgresql/data` guarda los datos junto al proyecto (un *bind mount*). Se ve y se copia como cualquier carpeta, y `docker compose down -v` no la borra.
