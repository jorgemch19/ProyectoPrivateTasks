# Private Tasks — todo

Marca cada casilla cuando la tarea esté hecha y probada. Las fases están explicadas en `plan.md`.

## Fase 0 — Arquitectura

- [x] Explicar la arquitectura y guardarla en `ARQUITECTURA.md`
- [x] Confirmar las decisiones del apartado 8 de `ARQUITECTURA.md`

## Fase 1 — Versión mínima: listas y tareas

- [x] Preparar el backend, el frontend y la base de datos para que arranquen con un comando
- [x] Guardar listas y tareas en la base de datos
- [x] Crear listas y verlas como columnas
- [x] Añadir tareas con título (si está vacío, no se crea)
- [x] Marcar tareas como hechas; las completadas al final de la lista
- [x] Eliminar tareas
- [x] Aviso si no se puede guardar un cambio
- [x] Textos preparados para traducir
- [x] Pruebas automáticas (backend: 21 con pytest; frontend: 8 con Vitest)
- [x] Probarlo y hacer commit

## Fase 2 — Inicio de sesión

### 2A — Backend

- [x] Comando para generar el hash de la contraseña
- [x] Tablas `sesiones` e `intentos_fallidos` (migración 0002)
- [x] Iniciar sesión (`POST /api/session`) y sesión de 30 días que se renueva con el uso
- [x] Listas y tareas solo con sesión iniciada (401 sin ella)
- [x] Cerrar sesión (`DELETE /api/session`)
- [x] Usuario o contraseña incorrectos (401, sin decir cuál)
- [x] Bloqueo por demasiados intentos: 5 fallos en 1 minuto desde la misma IP (429)
- [x] Pruebas automáticas (backend: 39 con pytest, 18 de ellas nuevas)
- [x] Probarlo en `/api/docs` y hacer commit

### 2B — Frontend

- [x] Pantalla de inicio de sesión con sus mensajes de error
- [x] Botón de cerrar sesión
- [x] Sesión caducada: volver al inicio de sesión y después al punto donde estaba
- [x] Pruebas automáticas (frontend: 16 con Vitest, 8 de ellas nuevas)
- [x] Probarlo y hacer commit

## Fase 3 — Detalles de la tarea

### 3A — Backend

- [x] Columnas nuevas en `tareas`: descripción, fecha, hora, favorita y cuándo se marcó (migración 0003)
- [x] Cambiar título y descripción (`PATCH /api/tasks/{id}`; título vacío → 422)
- [x] Fecha con hora opcional (hora sin fecha → 422; quitar la fecha quita la hora)
- [x] Favorita y cuándo se marcó
- [x] Solo se cambia lo que se envía
- [x] Pruebas automáticas (backend: 63 con pytest, 24 de ellas nuevas)
- [x] Probarlo en `/api/docs` y hacer commit

### 3B — Tarea desplegable, favorita y Completadas

- [x] Desplegar la tarea en su columna con guardado automático
- [x] Editar título (si se borra, recuperar el anterior) y descripción
- [x] Favorita con estrella y fondo amarillo
- [x] Sección Completadas (n) plegable
- [x] Contador de pendientes de cada lista
- [x] Pruebas automáticas (frontend: 28 con Vitest, 12 de ellas nuevas)
- [x] Probarlo y hacer commit

### 3C — Fechas

- [x] Elegir fecha con hora opcional
- [x] Fechas relativas
- [x] Color de vencida (y vencida + favorita)
- [x] Pruebas automáticas (frontend: 59 con Vitest, 31 de ellas nuevas)
- [x] Probarlo y hacer commit

## Fase 4 — Primer despliegue en el VPS

### 4A — Empaquetado para producción

- [x] Frontend compilado dentro de la imagen de Caddy (`frontend/Dockerfile.prod`, en dos etapas)
- [x] `Caddyfile`: `/api` al backend, el resto al frontend, HTTPS automático, compresión, caché y cabeceras de seguridad
- [x] IP real del navegador, sin que se pueda falsear
- [x] `compose.prod.yml`, con los puertos 80 y 443
- [x] `DOMINIO` en `.env.example`
- [x] Probado en local en los dos modos (HTTPS con `localhost` y HTTP `:80`); pruebas: 63 backend y 59 frontend siguen pasando
- [x] Probarlo en el navegador y hacer commit

### 4B — Copias de seguridad y guía

- [x] Contenedor de copias: diaria a las 4:00, se guardan 14 días
- [x] Comandos para hacer y recuperar una copia
- [x] `DESPLIEGUE.md`: instalar en Ubuntu, actualizar, copias, mudanza
- [x] Probado en local: copia, borrar una tarea, recuperar (vuelve); copia lanzada por crond; borrado de copias antiguas
- [x] Revisar la guía y hacer commit

### 4C — Instalación en el servidor

- [x] Instalarla en el servidor siguiendo la guía
- [x] Probarlo desde el ordenador y el móvil: copia y recuperación, IP real y bloqueo por intentos
- [x] Corregir la guía con lo aprendido en la instalación real
- [x] Hacer commit
- [ ] Mudanza al Ubuntu limpio (a finales de diciembre de 2026; el apartado 2 de la guía está sin probar)

## Fase 5 — Subtareas

### 5A — Backend

- [x] Columna `tarea_padre_id` en `tareas` (migración 0004)
- [x] Crear subtareas (`POST /api/tasks` con `tarea_padre_id`): un solo nivel, misma lista, no en tareas completadas (422); van al final de su tarea
- [x] Completar la tarea padre completa sus subtareas (las ya completadas conservan su momento)
- [x] Reglas de desmarcar (la tarea padre desmarca todas; una subtarea desmarca también su tarea padre completada)
- [x] Completar todas las subtareas no completa la tarea padre
- [x] Borrar una tarea borra también sus subtareas
- [x] Pruebas automáticas (backend: 84 con pytest, 21 de ellas nuevas)
- [x] Probarlo en `/api/docs` y hacer commit

### 5B — Frontend

- [x] Añadir subtareas desde la tarea desplegada
- [x] Subtareas pendientes con sangría debajo de su tarea
- [x] Subtarea completada sola con "de: tarea padre"
- [x] Agrupar las subtareas completadas dentro de su tarea padre completada
- [x] Contadores: la cabecera sin subtareas; Completadas (n) solo el primer nivel
- [x] Cambio optimista con las reglas de subtareas (y borrar la tarea padre quita sus subtareas)
- [x] Pruebas automáticas (frontend: 84 con Vitest, 25 de ellas nuevas)
- [x] Probarlo, hacer commit y actualizar el VPS

## Fase 6 — Deshacer, mover y borrar listas

### 6A — Backend

- [x] `actualizada_en` (la "versión") en las respuestas; eliminar responde con la tarea borrada
- [x] Mover a otra lista (`POST /api/tasks/{id}/move`): las subtareas van con su tarea; una subtarea movida pasa a ser tarea normal; aparece la primera
- [x] Renombrar listas (`PATCH /api/lists/{id}`) y borrarlas con sus tareas (`DELETE /api/lists/{id}`)
- [x] Deshacer completar, eliminar y mover (`POST /api/tasks/{id}/undo`) y borrar una lista (`POST /api/lists/{id}/undo`)
- [x] Si ha cambiado desde entonces, no se deshace nada (409)
- [x] Pruebas automáticas (backend: 134 con pytest, 50 de ellas nuevas)
- [x] Probarlo en `/api/docs` y hacer commit

### 6B — Frontend de las tareas

- [x] Aviso con Deshacer durante 5 segundos al completar, eliminar o mover
- [x] Menú de tres puntos: Eliminar y Mover a otra lista
- [x] Aviso si no se puede deshacer
- [x] Pruebas automáticas (frontend: 98 con Vitest, 14 de ellas nuevas)
- [x] Probarlo y hacer commit

### 6C — Frontend de las listas

- [x] Menú de la lista: cambiar nombre y eliminar
- [x] Confirmación con el número de tareas
- [x] Deshacer el borrado de una lista
- [x] Pruebas automáticas (frontend: 108 con Vitest, 10 de ellas nuevas)
- [x] Probarlo, hacer commit y actualizar el VPS

## Fase 7 — Ordenar arrastrando

Decisiones: deshacer «Cambiado a orden manual» recupera también el orden manual de antes; las subtareas van siempre en orden manual dentro de su tarea.

### 7A — Backend

- [x] Columna `modo_orden` en `listas`: `manual` o `fecha` (migración 0005)
- [x] Orden por fecha (`servicios/orden.py`); las subtareas, siempre en orden manual
- [x] Cambiar el modo de orden (`PATCH /api/lists/{id}` con `modo_orden`) sin perder el orden manual
- [x] Reordenar tareas y subtareas entre sus hermanas (`POST /api/tasks/{id}/reorder`)
- [x] Al arrastrar en una lista por fecha, pasa a manual partiendo del orden por fecha
- [x] Reordenar listas (`POST /api/lists/{id}/reorder`)
- [x] Deshacer el paso a orden manual (`POST /api/lists/{id}/undo` con `accion: "orden_manual"`), con 409 si algo ha cambiado
- [x] Pruebas automáticas (backend: 185 con pytest, 51 de ellas nuevas)
- [x] Probarlo con peticiones HTTP reales y hacer commit

### 7B — Frontend: arrastrar tareas y orden por fecha

- [x] Instalar dnd-kit (`@dnd-kit/core` 6.3.1, `@dnd-kit/sortable` 10.0.0, `@dnd-kit/utilities` 3.2.2)
- [x] Cada tarea con sus subtareas es un grupo (`GrupoTareas`): se arrastra entero
- [x] Arrastrar tareas y subtareas (cambio optimista), con ratón, dedo o teclado (asa ⠿)
- [x] Botón ⇅: «Mi orden» o «Fecha», y subtítulo con el modo
- [x] Aviso «Cambiado a orden manual» con Deshacer
- [x] Pruebas automáticas (frontend: 139 con Vitest, 31 de ellas nuevas)
- [x] Probarlo y hacer commit

### 7C — Frontend: arrastrar columnas

- [x] Arrastrar las columnas desde su cabecera (cambio optimista), con ratón, dedo o teclado (asa ⠿)
- [x] Mientras se cambia el nombre de una lista, su columna no se arrastra
- [x] Pruebas automáticas (frontend: 144 con Vitest, 5 de ellas nuevas)
- [x] Probarlo, hacer commit y actualizar el VPS

## Fase 8 — Iconos, colores y panel izquierdo

Decisiones: una selección de unos 200 iconos de Lucide con palabras de búsqueda en español; el panel solo tiene lo que ya funciona (Calendario, Favoritas, Ajustes e Importar llegan en sus fases); el color se guarda por su nombre (`"azul"`), no por su tono.

### 8A — Backend: icono, color y visible

- [x] Columnas `icono`, `color` y `visible` en `listas`; las listas que ya había reciben colores distintos (migración 0006)
- [x] Paleta fija de 10 colores (`servicios/paleta.py`); cada lista nueva, con el primer color libre
- [x] Cambiar icono, color y visible (`PATCH /api/lists/{id}`); color fuera de la paleta o icono mal escrito → 422
- [x] Contador `pendientes` en las respuestas de las listas (tareas principales pendientes, en la misma consulta)
- [x] Pruebas automáticas (backend: 214 con pytest, 29 de ellas nuevas, una de la migración con datos)
- [x] Probarlo con peticiones HTTP reales y hacer commit

### 8B — Frontend: panel izquierdo, iconos y colores

- [x] Instalar Lucide (`lucide-react` 1.72.0); catálogo de 229 iconos con palabras en español (`utilidades/iconos.ts`)
- [x] Panel izquierdo: listas con icono, color, contador y ojo; Nueva lista y Cerrar sesión
- [x] Selector de icono con buscador y paleta de colores (menú de la lista → Icono y color)
- [x] Mostrar y ocultar listas: las ocultas no son columna, pero siguen en el panel
- [x] Arrastrar columnas sin desordenar las listas ocultas
- [x] Pruebas automáticas (frontend: 192 con Vitest, 48 de ellas nuevas)
- [x] Probarlo y hacer commit

### 8C — Primera vez y diseño final

- [x] Mensaje de primera vez, sin listas, que crea la primera lista ahí mismo
- [x] Ilustraciones SVG propias: primera vez, lista sin tareas y «¡Todo hecho!»
- [x] Animación al completar (350 ms); un segundo clic la cancela; sin animación con «reducir movimiento»
- [x] Cabecera «Viernes, 30 de octubre · 2 tareas para hoy»
- [x] Diseño final: letra Google Sans Flex con Fontsource, casilla redonda, iconos de Lucide (estrella, ⋮, ⇅, fecha, Completadas), «Añadir tarea» en verde, columnas como tarjetas
- [x] Las subtareas de una favorita, también en amarillo (sin ser favoritas)
- [x] Pruebas automáticas (frontend: 210 con Vitest, 18 de ellas nuevas)
- [x] Probarlo, hacer commit y actualizar el VPS (junto con la 8D)

### 8D — Ajustes del diseño tras probarlo

- [x] Paso 1: las subtareas, dentro de la tarea desplegada (bajo «Subtareas»), como en el boceto; se siguen pudiendo arrastrar
- [x] Paso 2: fechas (vencida si es de hoy y la hora ya ha pasado; colores e iconos como en el boceto; pastillas «Hoy» y «10:00» en la tarea desplegada); reloj de la app que se actualiza solo
- [x] Paso 3: títulos y descripción más legibles (títulos con más grosor; descripción hasta 2 líneas en la fila; caja de la descripción a todo el ancho)
- [x] Pruebas automáticas (frontend: 223 con Vitest, 13 de ellas nuevas en la 8D)
- [x] Probarlo, hacer commit y actualizar el VPS

## Fase 9 — Favoritas y búsqueda

Decisiones: la pantalla en la que estás se guarda en la dirección (`#favoritas`), con código propio y sin librería; en Favoritas, las completadas van en «Completadas (n)» plegada y el contador del panel cuenta solo las pendientes; al pulsar una tarea de Favoritas o de Búsqueda, se despliega ahí mismo; la búsqueda no distingue mayúsculas ni tildes; el texto buscado no se guarda en la dirección.

### 9A — Backend: favoritas y búsqueda

- [x] Extensión `unaccent` de PostgreSQL (migración 0007)
- [x] Favoritas de todas las listas (`GET /api/tasks/favorites`): también las de listas ocultas y las completadas; pendientes primero, la marcada más recientemente primero
- [x] Búsqueda por título (`GET /api/tasks/search?q=`): sin mayúsculas ni tildes, % y _ como letras normales; listas ocultas y completadas; como mucho 100
- [x] Cada tarea con `padre_titulo` (para el «de: …» de las subtareas)
- [x] Pruebas automáticas (backend: 250 con pytest, 36 de ellas nuevas)
- [x] Probarlo con peticiones HTTP reales y hacer commit

### 9B — Frontend: navegación y vista Favoritas

- [x] Pantalla en la dirección (`#favoritas`) con `useVista()`: recargar y Atrás funcionan
- [x] Panel: Tareas y Favoritas (con contador de pendientes)
- [x] Vista Favoritas: cada tarea con su lista, Completadas (n) y estado vacío
- [x] Completar, quitar la estrella, desplegar, eliminar y mover desde Favoritas, con cambio optimista
- [x] Pruebas automáticas (frontend: 252 con Vitest, 29 de ellas nuevas)
- [x] Probarlo y hacer commit

### 9C — Frontend: búsqueda

- [x] Campo «Buscar tareas» en la cabecera, con espera de 300 ms, X y Escape
- [x] Resultados con su lista; las completadas en Completadas (n) abierta; estado vacío
- [x] Completar, editar, eliminar y mover desde los resultados (con las mismas claves de caché que Favoritas)
- [x] Pruebas automáticas (frontend: 271 con Vitest, 19 de ellas nuevas)
- [x] Probarlo, hacer commit y actualizar el VPS

### 9D — La búsqueda filtra la pantalla en la que estás

Decisiones: el buscador filtra, en la misma pantalla, las columnas visibles o las favoritas; una subtarea que coincide se ve con su tarea padre; una columna sin coincidencias se queda con un aviso; «Completadas (n)» cuenta solo las que coinciden y sigue plegada; mientras buscas no se arrastran tareas; se quita la búsqueda del backend.

- [x] Filtro en el navegador (`utilidades/filtro.ts`), sin mayúsculas ni tildes; `normalizar` pasa a `utilidades/texto.ts`
- [x] Columnas filtradas, con aviso si no queda nada y sin arrastrar tareas
- [x] Favoritas filtrada
- [x] Quitar la pantalla de resultados, la espera de 300 ms y `GET /api/tasks/search`
- [x] Pruebas automáticas (backend: 224 con pytest; frontend: 280 con Vitest, 29 de ellas nuevas)
- [x] Probarlo y hacer commit
- [x] Actualizar el VPS

## Extra — Elegir fecha y hora

Decisiones: una ventana propia en el centro de la pantalla, con el fondo borroso, en lugar de los selectores del navegador; fecha y hora en la misma ventana; atajos Hoy, Mañana y Próxima semana; cada elección se guarda al momento y cierra la ventana; el fondo borroso también en las otras ventanas.

- [x] Cuentas del calendario (`utilidades/calendario.ts`): semanas del mes empezando en lunes, sumar días y meses, el lunes que viene, leer una hora escrita
- [x] Ventana «Fecha y hora» (`SelectorFecha.tsx`): atajos, calendario con teclado, horas rápidas y «Otra hora»
- [x] Las pastillas de fecha y hora la abren; el foco vuelve a la pastilla al cerrarla
- [x] Fondo borroso en todas las ventanas
- [x] Pruebas automáticas (frontend: 342 con Vitest, 62 de ellas nuevas)
- [x] Probarlo, hacer commit y actualizar el VPS

## Fase 10 — Calendario: mes y semana

Decisiones: las tareas salen de la caché del navegador, sin dirección nueva en el backend (sustituye a «Consulta de tareas por rango de fechas»); también salen las subtareas con fecha; el buscador también filtra las etiquetas del calendario; en la dirección solo va `#calendario` (al recargar, el mes de hoy); la semana empieza en lunes; en esta fase, pulsar un día no hace nada (la vista de día es de la fase 11).

### 10A — Llegar al calendario y la rejilla del mes

- [x] `#calendario` en la dirección
- [x] Panel: selector Tareas | Calendario y, debajo, Favoritas
- [x] Cabecera con «Noviembre de 2026», ‹ Hoy › y el buscador
- [x] Rejilla del mes (`rejillaDelMes` en `utilidades/calendario.ts`): empieza en lunes, días de los meses de al lado en gris, hoy en un círculo verde
- [x] Pruebas automáticas (frontend: 355 con Vitest, 13 de ellas nuevas)
- [x] Probarlo y hacer commit

### 10B — Las tareas en el mes

- [x] Tareas pendientes con fecha de las listas visibles, desde la caché, también subtareas (`useTareasDeListas`, `tareasPorDia`)
- [x] Orden en cada día: por hora, las de todo el día al final
- [x] Etiquetas con el icono y el color de su lista, hora y título; vencidas en rojo
- [x] Días llenos (más de 3): 2 etiquetas, iconos de colores y «+N» (`repartirDia`)
- [x] El buscador filtra las etiquetas
- [x] Pruebas automáticas (frontend: 371 con Vitest, 16 de ellas nuevas)
- [x] Probarlo y hacer commit

### 10C — Vista de semana

- [x] Selector Mes | Semana en la cabecera
- [x] Vista de semana: una fila de casillas altas, título «9–15 nov 2026», hasta 10 etiquetas por día
- [x] ‹ › de semana en semana; al cambiar de modo, la semana del día 1 del mes que ves (o la de hoy) y vuelta a su mes
- [x] Pruebas automáticas (frontend: 383 con Vitest, 12 de ellas nuevas)
- [x] Probarlo y hacer commit
- [x] Actualizar el VPS (junto con la 9D y el selector de fecha)

## Fase 11 — Calendario: vista de día

Decisiones: la vista de día es un panel a la derecha del calendario, como en el boceto, en Mes y en Semana (se abre al pulsar un día, se cierra con la X, no va en la dirección); sus tareas son como las de Favoritas (completar, estrella, ⋮ y desplegar); solo pendientes, y el buscador también lo filtra; al crear, solo listas visibles (por defecto la primera, recuerda la última elegida); `POST /api/tasks` acepta `fecha`, sin hora.

### 11A — Backend: crear una tarea con fecha

- [x] `POST /api/tasks` acepta `fecha` opcional (sin hora; si se envía `hora`, se ignora)
- [x] Pruebas automáticas (backend: 232 con pytest, 8 de ellas nuevas)
- [x] Probarlo con peticiones HTTP reales (backend en marcha, sesión temporal, todo borrado al acabar)
- [x] Hacer commit

### 11B — Frontend: abrir un día

- [x] Pulsar un día abre el panel a la derecha (Mes y Semana); el día abierto con borde verde; X para cerrar
- [x] Título, contador y las tareas pendientes del día (como en Favoritas), por hora y las de todo el día al final
- [x] El buscador también filtra el panel
- [x] Pruebas automáticas
- [x] Probarlo y hacer commit

### 11C — Frontend: crear tareas desde el día

- [x] «Nueva tarea para este día»: título, Lista (solo visibles) y Añadir
- [x] Título vacío no crea nada; error con Reintentar
- [x] Pruebas automáticas
- [x] Probarlo, hacer commit y actualizar el VPS

## Fase 12 — Ajustes

Decisiones: «cerrar todas» cierra las demás, menos este dispositivo; al empezar, el idioma y la zona del navegador (en la base de datos empiezan sin elegir); la zona se elige con un desplegable y «Usar la de este dispositivo»; antes de iniciar sesión, el tema y el idioma que recuerda este navegador; Ajustes es una pantalla más (`#ajustes`).

### 12A — Backend: guardar los ajustes

- [x] Tabla `ajustes` con una sola fila: tema (automático por defecto), idioma y zona (sin elegir) — migración 0008
- [x] `GET /api/settings` y `PATCH /api/settings`, con sesión
- [x] Tema, idioma y zona comprobados (422); la zona, con el catálogo de zonas (`zoneinfo` + `tzdata`)
- [x] Pruebas automáticas (backend: 260 con pytest, 28 de ellas nuevas)
- [x] Probarlo con peticiones HTTP reales (backend en marcha, sesión temporal, todo como estaba al acabar)
- [x] Hacer commit

### 12B — Frontend: pantalla Ajustes y tema

- [x] `#ajustes` y botón Ajustes en el pie del panel; en Ajustes, sin buscador
- [x] Leer y cambiar los ajustes (optimista, con Reintentar)
- [x] Tema claro, oscuro o automático (sigue al sistema); colores del tema oscuro, también los de las listas (contraste WCAG comprobado)
- [x] El tema que recuerda este navegador, para el inicio de sesión y sin destello al abrir
- [x] Pruebas automáticas (frontend: 421 con Vitest, 23 de ellas nuevas)
- [x] Probarlo en el navegador y hacer commit

### 12C — Idioma español o inglés

- [x] `en.json` con todos los textos; las mismas claves y huecos que `es.json` (una prueba lo vigila)
- [x] Elegir el idioma; la primera vez, el del navegador (se guarda en Ajustes); antes de entrar, el que recuerda este navegador
- [x] Fechas y horas en el idioma elegido; `<html lang>`
- [x] Pruebas automáticas (frontend: 451 con Vitest, 30 de ellas nuevas)
- [x] Probarlo en el navegador y hacer commit

### 12D — Zona horaria

- [x] `zonaHoraria()` lee la de Ajustes; el reloj de la app se entera al cambiarla
- [x] Desplegable (con su desfase, «GMT+01:00») y «Usar la de este dispositivo»; «Ahora allí: …»
- [x] La primera vez, la del navegador (en un `PATCH` aparte del idioma)
- [x] El servidor acepta todas las zonas del desplegable (comprobado: 419)
- [x] Pruebas automáticas (frontend: 463 con Vitest, 12 de ellas nuevas)
- [x] Probarlo en el navegador y hacer commit

### 12E — Dispositivos conectados

- [x] Backend: `GET /api/sessions`, `DELETE /api/sessions/{id}` y `DELETE /api/sessions/others`
- [x] Frontend: lista de dispositivos con nombre legible («Chrome en Windows») y último uso; «Este dispositivo», sin botón; cerrar una o las demás (con confirmación)
- [x] Pruebas automáticas (backend: 271 con pytest, 11 de ellas nuevas; frontend: 482 con Vitest, 19 de ellas nuevas)
- [x] Probarlo con peticiones HTTP reales (dos sesiones temporales: cerrar una, la otra sigue; borradas al acabar)
- [x] Probarlo con el móvil o una ventana de incógnito, hacer commit y actualizar el VPS

## Fase 13 — Importar y exportar (descartada)

Descartada el 30 de noviembre de 2026: sin importación ni exportación (ver «Fuera del proyecto» en el spec). Las fases siguientes conservan su número.

## Fase 14 — Móvil e instalable

Decisiones: una versión nueva avisa con «Actualizar» (no recarga sola); en el móvil las columnas no se arrastran (las tareas, sí); calendario y Ajustes, adaptados lo justo; «móvil» = menos de 768 px de ancho; servidor inaccesible con datos guardados = sin conexión; en el menú del móvil, pulsar una lista lleva a ella.

### 14A — Tareas en el móvil

- [x] `useEsMovil()` y `columnaActual()` (`utilidades/pantalla.ts`)
- [x] Una lista cada vez, deslizando de lado (`scroll-snap`, sin librería); la siguiente asoma
- [x] Cabecera del boceto (`CabeceraMovil`): ☰, la lista que se ve, puntos y lupa
- [x] Panel izquierdo como menú: X, Escape, tocar fuera o elegir pantalla lo cierran; pulsar una lista visible lleva a ella
- [x] Las columnas no se arrastran en el móvil; las tareas, sí
- [x] Pruebas automáticas (frontend: 501 con Vitest, 19 de ellas nuevas)
- [x] Probarlo en un navegador real (Chromium en modo móvil, con eventos de dedo; sesión temporal, borrada al acabar)
- [x] Hacer commit

### 14B — Calendario, Favoritas y Ajustes en el móvil

- [x] Favoritas y Ajustes caben (el desplegable de la zona, a todo el ancho)
- [x] Mes con iconos de colores y «+N» (`ETIQUETAS_MOVIL`); semana en filas con «LUN 30»
- [x] Vista de día a pantalla completa, como ventana (foco en la X, Escape, el foco vuelve al día)
- [x] Trampa de foco común (`utilidades/foco.ts`) para el menú y la vista de día
- [x] Pruebas automáticas (frontend: 506 con Vitest, 5 de ellas nuevas)
- [x] Probarlo en un navegador real (Chromium en modo móvil y de escritorio)
- [x] Hacer commit

### 14C — Instalable

- [x] Icono de la app (`public/icono.svg`) y sus PNG, normal y *maskable* (generados una vez con `npx`)
- [x] Manifiesto y *service worker* (`vite-plugin-pwa` 2.0.0), sin guardar `/api`; apagado en desarrollo
- [x] Aviso «Hay una versión nueva · Actualizar» (busca versiones al abrir y cada hora)
- [x] `DESPLIEGUE.md`: qué pasa en el móvil al actualizar
- [x] Pruebas automáticas (frontend: 509 con Vitest, 3 de ellas nuevas)
- [x] Probarlo con la imagen de producción en local: manifiesto, instalable según Chrome, sin red abre, `/api` fuera de la caché, aviso y Actualizar
- [x] Hacer commit, actualizar el VPS e instalarla en el móvil

### 14D — Sin conexión y servidor inaccesible

- [x] Librerías: `@tanstack/react-query-persist-client` y `@tanstack/query-async-storage-persister` 5.108.2, `idb-keyval` 6.3.0 (dependencias normales)
- [x] Copia de la caché en IndexedDB (`api/persistencia.ts`, `PersistQueryClientProvider` en `main.tsx`); se borra al cerrar sesión o caducar (`olvidarSesion`); sin dispositivos ni sesión vacía
- [x] ¿Hay conexión? (`api/conexion.ts`): `navigator.onLine` + la última petición (`cliente.ts` avisa: fetch falla o 502/503/504 = sin conexión)
- [x] Aviso «Sin conexión · Solo puedes ver tus tareas» con Reintentar (`AvisoSinConexion`) y solo lectura en columnas, tareas, detalle, panel, primera vez, día del calendario y Ajustes
- [x] Pantalla completa «No se puede conectar con el servidor» con Reintentar (`PantallaSinServidor`, en `App.tsx`)
- [x] Fallos encontrados al probar en el navegador real, arreglados: la copia se vaciaba sola sin conexión (`seGuarda` guarda lo que tiene datos); TanStack arrancaba creyendo que había red (`onlineManager.setOnline(navigator.onLine)`); `gcTime` de 30 días se pasaba del máximo de `setTimeout` y lo recuperado se tiraba al momento (`TIEMPO_EN_MEMORIA = Infinity`); en el móvil las favoritas no entraban en la copia (`useFavoritas()` en `PantallaTareas`)
- [x] Pruebas automáticas (frontend: 536 con Vitest, 27 de ellas nuevas)
- [x] Probarlo con la imagen de producción en un Chromium real (móvil): copia, modo avión, vuelta de la red, servidor caído, Reintentar y cerrar sesión (18 comprobaciones OK; sesión, contenedor e imagen de prueba borrados al acabar)
- [x] Documentar: `ARQUITECTURA.md` y `APRENDIZAJE.md`
- [x] Hacer commit, actualizar el VPS y probarlo en el móvil (modo avión)

## Fase 15 — Cierre de la versión 1

Decisiones: las pruebas en un navegador real, con Playwright dentro de Docker (imagen oficial), contra la imagen de producción y en un "mundo de pruebas" aparte (`compose.e2e.yml`, base de datos desechable); README en inglés (`README.md`) y en español (`README.es.md`); licencia MIT.

### 15A — Playwright en Docker y primer recorrido

- [x] `compose.e2e.yml`: base de datos desechable (tmpfs), backend con usuario de prueba, app de producción y Playwright (imagen `v1.65.1-noble`)
- [x] `e2e/`: `package.json` (`@playwright/test` 1.65.1, la misma versión que la imagen), `playwright.config.ts` (escritorio y móvil), ayudas (entrar una vez con `storageState`, `vaciarCuenta`)
- [x] Recorrido de la sesión: contraseña incorrecta, entrar a la bienvenida, cerrar sesión, entrar con la sesión guardada (Playwright: 9 pruebas, 4 en cada proyecto más la de preparar)
- [x] Comprobado que una prueba rota falla, con captura, vídeo y traza; y que `down -v` no deja nada y no toca los datos de desarrollo
- [x] Probarlo (también un fallo a propósito, con su informe) y hacer commit

### 15B — Los recorridos principales

- [x] Ayudas para preparar datos por la API (`crearLista`, `crearTarea`, `cambiarLista`) y para la pantalla (`columna`, `titulosPendientes`, `irA`)
- [x] Listas y tareas (`listas-y-tareas.spec.ts`): crear listas y tareas, título vacío, recargar; editar título, descripción y fecha; título borrado
- [x] Completar y deshacer (`completar-y-deshacer.spec.ts`): completar con subtareas, eliminar, mover con subtarea, borrar lista con confirmación; el aviso se va a los 5 s (reloj falso)
- [x] Ordenar arrastrando (`ordenar.spec.ts`): tareas con teclado y con ratón, columnas (en el móvil no se mueven), orden por fecha → manual con Deshacer
- [x] Calendario (`calendario.spec.ts`, con reloj fijo): mes, semana, abrir un día y crear desde él
- [x] Móvil (`movil.spec.ts`): deslizar con el dedo (eventos de Chromium por CDP), puntos, menú ☰, día a pantalla completa
- [x] Dos pasadas completas seguidas, con `down -v` entre medias: 42 pasan y 5 se saltan a propósito (unos 2,5 minutos cada una)
- [x] Probarlo y hacer commit

### 15C — Repaso de "Qué pasa cuando algo falla" y de las reglas

- [x] Tabla «caso → prueba» en `ARQUITECTURA.md` (§9 «Cómo se prueba»): todas las filas de los apartados 2 y 5 del spec tienen prueba automática
- [x] Lo que solo se probaba con piezas sueltas, ahora también en un navegador real (`e2e/pruebas/fallos.spec.ts`): no se puede guardar, deshacer lo que ya ha cambiado, sesión caducada, sin conexión (también abriendo la app sin red), servidor inaccesible sin copia. «Demasiados intentos» se queda sin Playwright: bloquearía a las demás pruebas
- [x] Arreglado en las pruebas: el navegador ligero de Playwright no tenía service worker; ahora el Chromium completo (`channel: "chromium"`)
- [x] Dos pasadas completas seguidas, con `down -v` entre medias: 52 pasan y 5 se saltan a propósito (unos 4–5 minutos cada una)
- [x] Probarlo y hacer commit

### 15D — README, capturas y licencia

Decisiones: titular de la licencia, `jorgemch19`; los documentos de trabajo se quedan públicos tal cual, y el README los enlaza en «Cómo se hizo».

- [x] Capturas automáticas con datos inventados (`e2e/capturas/capturas.spec.ts`, configuración aparte): 8 en `docs/capturas/` (tareas en claro y en oscuro, calendario, móvil; en español y en inglés)
- [x] `README.md` (inglés) y `README.es.md` (español): qué es, capturas, privacidad, estado, probarla en tu ordenador, instalarla en Ubuntu con dominio, actualizar, copias, problemas, pruebas, tecnología y cómo se hizo
- [x] `LICENSE` (MIT, 2026, jorgemch19)
- [x] Repaso antes de publicar: nunca se ha subido un `.env`; el único hash es el de prueba (`compose.e2e.yml`); ningún archivo tiene correos ni dominios reales. Pendiente de decidir: el correo de autor de los commits
- [ ] Revisarlo, hacer commit y hacer público el repositorio

### 15E — Uso diario y prueba con otra persona

Retoques tras un tiempo de uso (20 de diciembre de 2026). Decisiones: «Hoy» y «Mañana» salen solo si la tarea no tiene fecha; de la descripción se quitan las líneas vacías del principio y del final, no las de en medio; con una subtarea a medio escribir, pulsar fuera no pliega la tarea.

- [x] «Hoy» y «Mañana» de un toque en la tarea o subtarea desplegada
- [x] Pulsar fuera pliega la tarea desplegada (columnas, Favoritas y día del calendario), con `utilidades/pulsarFuera.ts`
- [x] Descripción sin líneas vacías al principio ni al final
- [x] Pruebas automáticas (frontend: 557 con Vitest, 21 de ellas nuevas; Playwright: 55, 3 de ellas nuevas, y 6 saltadas a propósito)
- [x] Un solo tipo de servidor, Ubuntu con Caddy: puertos en `compose.prod.yml`, sin `compose.puertos.yml`; `Caddyfile`, `.env.example`, guía, README y documentos al día
- [x] `docker-compose.vps.yml` para un VPS con su propio Caddy (22 de diciembre de 2026): sin `ports:`, `privatetasks_web` en `proxy_net`, el resto en la red interna, datos en `./data`, `healthcheck` y `service_healthy`; la IP real solo se cree desde la red de delante (Caddy de la app y backend). Probado en local con un Caddy que hace de el del VPS: primer arranque, HTTPS, bloqueo con la IP real, IP inventada ignorada, copias en `data/copias` y reinicio
- [ ] Instalarla en el VPS (DESPLIEGUE.md, apartado 7) y conectar el Caddy del servidor
- [x] Documentos de trabajo (spec, plan, todo, ARQUITECTURA, APRENDIZAJE y CLAUDE) fuera de GitHub: en `.gitignore`, solo en el ordenador. Siguen en los commits antiguos (no se reescribe el historial)
- [ ] Probar los retoques, hacer commit y actualizar el VPS
- [ ] Una semana de uso diario en el ordenador y en el móvil
- [ ] Probarlo con alguien que no conoce el proyecto (instalarla siguiendo solo el README)
- [ ] Arreglar lo que salga, hacer commit, actualizar el VPS y etiqueta `v1.0.0`
