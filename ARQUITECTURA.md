# Private Tasks — arquitectura

Este documento explica **de qué piezas está hecha la app, para qué sirve cada una y cómo hablan entre sí**. Lo que la app tiene que hacer está en `spec.md`; el orden en que se construye, en `plan.md`.

## 1. La idea en una frase

El **navegador** muestra las pantallas (React). Cuando hace falta leer o guardar algo, le pide los datos al **servidor** (FastAPI), que es el único que habla con la **base de datos** (PostgreSQL). Delante de todo hay una **puerta** (Caddy) que pone el candado HTTPS. Todo eso vive en cajas separadas (contenedores Docker) que se arrancan juntas con un solo comando.

## 2. Esquema general

```
 ORDENADOR O MÓVIL
 ┌─────────────────────────────────────────────┐
 │ Navegador (Chrome)                          │
 │                                             │
 │   Frontend: React (web instalable, PWA)     │
 │   pantallas · botones · traducciones        │
 │        │                                    │
 │   Caché de datos (TanStack Query)           │
 │   + copia sin conexión (IndexedDB)          │
 └────────┼────────────────────────────────────┘
          │  HTTPS: peticiones y respuestas en JSON
          │  (la cookie de sesión viaja en cada una)
          ▼
 VPS UBUNTU · Docker Compose
 ┌─────────────────────────────────────────────┐
 │  ┌─────────────────┐                        │
 │  │ Caddy           │  "/"      → archivos   │
 │  │ (la puerta)     │             del front  │
 │  └────────┬────────┘  "/api/*" → backend    │
 │           │                                 │
 │           ▼  HTTP interno                   │
 │  ┌─────────────────┐   SQL   ┌────────────┐ │
 │  │ Backend         │───────▶ │ PostgreSQL │ │
 │  │ FastAPI         │ ◀───────│            │ │
 │  └────────┬────────┘         └─────┬──────┘ │
 │           ┆ (más adelante)         │        │
 │           ▼                  volumen: datos │
 │  ┌─────────────────┐         en el disco    │
 │  │ ntfy            │──▶ aviso al móvil      │
 │  └─────────────────┘                        │
 │                                             │
 │  .env: usuario, hash de la contraseña,      │
 │        contraseña de la base de datos       │
 └─────────────────────────────────────────────┘
```

Solo Caddy está expuesto a internet (puertos 80 y 443). El backend y la base de datos están en una red interna de Docker y **no se pueden alcanzar desde fuera**.

## 3. Las piezas, una a una

### Las cuatro grandes (ya decididas en el spec)

| Pieza | Qué es | Para qué la usamos | Analogía |
| --- | --- | --- | --- |
| **React** | Librería para construir pantallas en el navegador | Todo lo que ves y tocas: columnas, tareas, calendario, ajustes | El escaparate y el mostrador de una tienda |
| **FastAPI** (Python) | Framework para crear una API web | Recibe las peticiones, comprueba la sesión, aplica las reglas del spec (subtareas, deshacer, orden...) y guarda en la base de datos | El dependiente que atiende y sabe las normas |
| **PostgreSQL** | Base de datos | Guarda listas, tareas, ajustes y sesiones de forma segura y duradera | El almacén con estanterías ordenadas |
| **Docker Compose** | Herramienta para arrancar varios contenedores juntos | Arrancar Caddy, backend y base de datos con `docker compose up`, igual en mi ordenador y en el VPS | El edificio donde está cada sala de la tienda |

### Piezas de apoyo (propuesta, para confirmar)

**En el servidor (backend)**

| Pieza | Para qué |
| --- | --- |
| **Uvicorn** | El programa que "ejecuta" FastAPI y escucha peticiones. |
| **Pydantic** | Viene con FastAPI. Comprueba que los datos que llegan tienen la forma correcta (por ejemplo, que el título es texto). Si no, responde con un error claro. |
| **SQLAlchemy** | Permite trabajar con la base de datos usando clases de Python (`Tarea`, `Lista`) en lugar de escribir SQL a mano. |
| **Alembic** | Lleva el historial de cambios de las tablas ("migraciones"). Cuando en la fase 5 añadamos subtareas, Alembic modifica la tabla sin perder los datos que ya hay. |
| **Argon2** | Algoritmo para convertir la contraseña en un *hash*. Así el `.env` nunca contiene la contraseña real. |
| **pytest** | Pruebas automáticas del backend (las reglas del apartado 2 y los fallos del apartado 5 del spec). |

**En el navegador (frontend)**

| Pieza | Para qué |
| --- | --- |
| **Vite** | Herramienta para desarrollar (recarga al instante al guardar un archivo) y para "empaquetar" el frontend en archivos listos para el servidor. |
| **TypeScript** | JavaScript con tipos: avisa de errores (como escribir `tarea.titlo`) antes de ejecutar. Recomendado, pero es una decisión tuya (ver apartado 8). |
| **TanStack Query** | Gestiona los datos que vienen del servidor: los guarda en caché, los recarga y permite el **cambio optimista** (la tarea se marca al instante y, si el servidor falla, se deshace en pantalla con aviso y **Reintentar**, como pide el spec). |
| **TanStack Query Persist** (`@tanstack/react-query-persist-client` y `@tanstack/query-async-storage-persister` 5.108.2) + **idb-keyval** (6.3.0) | Guardan una copia de la caché de TanStack Query en IndexedDB y la recuperan al abrir la app, para ver las tareas sin conexión (fase 14D). |
| **react-i18next** | Traducciones. Los textos van en archivos `es.json` y `en.json` en vez de escritos dentro del código. |
| **dnd-kit** | Arrastrar y soltar tareas y columnas (fase 7), con ratón, dedo y teclado. Se usa la versión estable (`@dnd-kit/core` 6 y `@dnd-kit/sortable`); la nueva, `@dnd-kit/react`, todavía no ha llegado a la 1.0. |
| **Lucide** (`lucide-react` 1.72) | Colección grande de iconos libres (fase 8). La app usa una selección de 229 para las listas, con palabras de búsqueda en español (`utilidades/iconos.ts`), y algunos más para los botones (ojo, más, cerrar sesión). Como cada icono se importa por su nombre, en la app solo entran los que se usan. |
| **Intl** (viene con el navegador) | Calcular y mostrar fechas: "Hoy", "Mañana", "Hace 3 días", con la zona horaria de Ajustes. Sustituye a date-fns, que se había previsto: no hace falta instalar nada y ya sabe inglés (ver apartado 8). |
| **Fontsource** (`@fontsource-variable/google-sans-flex` 5.3.2) | La letra de la app, Google Sans Flex (licencia libre OFL), servida desde mi propio servidor, en vez de cargarla de Google Fonts. Así el navegador no avisa a Google cada vez que abro la app. Va dividida por alfabetos: el navegador solo descarga la parte latina (unos 50 KB). |
| **vite-plugin-pwa** (2.0.0, de desarrollo) | Convierte la web en instalable (fase 14C): al compilar crea el manifiesto y el *service worker* (con Workbox) que guarda la app en el móvil. Solo se usa al compilar; al navegador llega el código que genera. Los iconos se crearon una vez con `@vite-pwa/assets-generator` (con `npx`, sin instalarlo). |
| **Vitest + Playwright** | Pruebas del frontend: Vitest para piezas sueltas y Playwright para los recorridos completos en un navegador real (fase 15). Playwright (`@playwright/test` 1.65.1) va en su propia carpeta, `e2e/`, y se ejecuta dentro de su imagen oficial de Docker, de la misma versión (ver «Pruebas en un navegador real» en el apartado 6). |

**En el despliegue**

| Pieza | Para qué |
| --- | --- |
| **Caddy** | La "puerta" del servidor. Consigue y renueva solo el certificado HTTPS (Let's Encrypt), sirve los archivos del frontend y reenvía las peticiones `/api/...` al backend. |
| **Contenedor de copias** | Hace con `pg_dump` una copia de la base de datos cada día a las 4:00 (con `crond`), guarda las de los últimos 14 días y trae los comandos `copia` y `restaurar`. Está en un contenedor, no en el cron del servidor, para no tener que configurar nada fuera de Docker. Cómo se usa: `DESPLIEGUE.md`. |
| **ntfy** (más adelante) | Enviar recordatorios al móvil sin depender de Google. Se añadirá como un contenedor más. |

## 4. Cómo se comunican

### Navegador ⇄ servidor: una API REST con JSON

El frontend y el backend se hablan con **peticiones HTTP**. Cada petición es un verbo + una dirección, y los datos van en **JSON** (texto con formato `{"clave": "valor"}`).

| Petición | Qué hace |
| --- | --- |
| `GET /api/lists` | Dame mis listas (visibles y ocultas, cada una con su contador de pendientes) |
| `POST /api/lists` | Crea una lista |
| `GET /api/lists/{id}/tasks` | Dame las tareas de esta lista |
| `POST /api/tasks` | Crea una tarea (desde la fase 11, también con su `fecha`, al crearla desde un día del calendario) |
| `PATCH /api/tasks/{id}` | Cambia algo de una tarea (título, hecha, favorita...) |
| `DELETE /api/tasks/{id}` | Borra una tarea (en realidad la marca como borrada) y la devuelve |
| `POST /api/tasks/{id}/move` | La mueve a otra lista (fase 6) |
| `POST /api/tasks/{id}/undo` | Deshace completar, eliminar o mover (fase 6) |
| `PATCH /api/lists/{id}` | Cambia el nombre (fase 6), el modo de orden (fase 7), el icono, el color o si se ve (fase 8) |
| `DELETE /api/lists/{id}` | Borra una lista con sus tareas y la devuelve (fase 6) |
| `POST /api/lists/{id}/undo` | Deshace el borrado de una lista (fase 6) o el paso a orden manual (fase 7) |
| `POST /api/tasks/{id}/reorder` | Coloca la tarea debajo de otra al arrastrarla (fase 7) |
| `POST /api/lists/{id}/reorder` | Coloca la columna a la derecha de otra al arrastrarla (fase 7) |
| `GET /api/tasks/favorites` | Las favoritas de todas las listas, también de las ocultas (fase 9) |
| `GET /api/settings` | Los ajustes: tema, idioma y zona horaria (fase 12) |
| `PATCH /api/settings` | Cambia uno o varios ajustes (fase 12) |
| `GET /api/sessions` | Los dispositivos con la sesión iniciada, y cuál es este (fase 12) |
| `DELETE /api/sessions/{id}` | Cierra la sesión de un dispositivo (fase 12) |
| `DELETE /api/sessions/others` | Cierra la sesión de todos los dispositivos menos este (fase 12) |

(La lista completa se irá definiendo fase a fase. FastAPI genera sola una página de documentación en `/api/docs` donde se pueden probar todas.)

**Subtareas (fase 5).** No tienen direcciones propias. Una subtarea se crea con `POST /api/tasks` añadiendo `tarea_padre_id`, y `GET /api/lists/{id}/tasks` devuelve tareas y subtareas en una sola lista plana; el frontend las agrupa. Un `PATCH` que completa o desmarca una tarea puede cambiar también sus subtareas o su tarea padre (reglas del spec, apartado 2), todo en una transacción. La respuesta trae solo la tarea pedida: para ver el resto, el frontend vuelve a pedir la lista.

En el frontend, `agruparTareas` (`utilidades/subtareas.ts`) convierte esa lista plana en lo que pinta la columna: cada tarea pendiente con sus subtareas pendientes debajo y, en Completadas, las tareas completadas con sus subtareas dentro y las subtareas completadas solas con «de: …». Para el cambio optimista, `cambiarEnLista` (`api/tareas.ts`) repite en pequeño las reglas en cascada del backend. Cuando llega la respuesta, la lista se vuelve a pedir y manda lo que diga el servidor.

### Ejemplo completo: marcar una tarea como hecha

```
 Tú            React              Caddy        FastAPI              PostgreSQL
 │ clic ✓       │                   │             │                     │
 │─────────────▶│ la pinta hecha    │             │                     │
 │              │ al instante       │             │                     │
 │              │ PATCH /api/tasks/42  {"completada": true}             │
 │              │──────────────────▶│────────────▶│ ¿sesión válida?     │
 │              │                   │             │ aplica las reglas   │
 │              │                   │             │ (y sus subtareas)   │
 │              │                   │             │ UPDATE tasks ...    │
 │              │                   │             │────────────────────▶│
 │              │                   │             │◀──────── ok ────────│
 │              │◀── 200 + tarea ───│◀────────────│                     │
 │              │ confirma; si fuera error: la desmarca y avisa         │
 │◀─────────────│ "Deshacer" 5 s    │             │                     │
```

Lo importante: **las reglas viven en el backend.** El frontend pinta y pregunta; el backend decide. Así, aunque mañana hagamos una app Android nativa, las reglas no se duplican.

### Backend ⇄ base de datos: SQL

FastAPI usa SQLAlchemy para traducir operaciones de Python a SQL (`SELECT`, `INSERT`, `UPDATE`) y enviarlas a PostgreSQL por la red interna de Docker. Las operaciones con varios pasos (completar una tarea y sus subtareas, borrar una lista con sus tareas) se hacen en una **transacción**: o se guarda todo o nada.

### La sesión: una cookie

1. En el inicio de sesión (`POST /api/session`), el backend compara el usuario y la contraseña con el `.env` (la contraseña, con su hash Argon2).
2. Si son correctos, crea una fila en la tabla **sesiones** (dispositivo, último uso, caducidad) y devuelve al navegador una **cookie** con un código largo y aleatorio. En la tabla no se guarda el código, sino su **huella SHA-256**: si alguien copiara la base de datos, no podría usar las sesiones.
3. El navegador envía esa cookie sola en cada petición a `/api`. La cookie es `HttpOnly` (el código JavaScript no puede leerla, así que un script malicioso no puede robarla), `SameSite=Lax` (otras webs no pueden usarla para hacer cambios) y `Secure` (solo viaja por HTTPS; desactivado en desarrollo con `COOKIE_SEGURA=false`).
4. Un **portero** (`requerir_sesion` en `backend/app/dependencias.py`) está delante de listas y tareas: sin una sesión válida responde **401**. Si es válida, la renueva otros 30 días.
5. Cerrar la sesión (`DELETE /api/session`) = borrar su fila. Por eso guardamos las sesiones en la base de datos: así funciona "Dispositivos conectados".
6. **Demasiados intentos:** cada fallo se apunta en **intentos_fallidos** con la IP. Con 5 fallos de la misma IP en un minuto, esa IP recibe **429** durante ese minuto, incluso con la contraseña correcta.
7. **En el frontend**, `App.tsx` pregunta al abrir `GET /api/session` y muestra la pantalla de inicio de sesión o la app. Si cualquier otra petición recibe un **401**, `cliente.ts` avisa a `App.tsx`, que borra los datos de la caché y vuelve al inicio de sesión con el mensaje "Tu sesión ha caducado". Entrar no cambia la dirección de la página, así que se vuelve a la misma pantalla.

**La IP real detrás del proxy.** El backend nunca recibe las peticiones directamente: le llegan a través de Vite (en desarrollo) o de Caddy (en el VPS). Los dos añaden la cabecera `X-Forwarded-For` con la IP del navegador, y `ProxyHeadersMiddleware` (en `main.py`) la lee. Fiarse de esa cabecera es seguro porque el backend no está expuesto fuera de la red de Docker, y Caddy la reescribe con la IP real (no deja que el navegador la falsee).

### Deshacer (fase 6)

1. Cada respuesta de la API trae `actualizada_en`, la **versión** de la tarea o la lista: cambia cada vez que se guarda algo en esa fila. Por eso `DELETE` responde con lo borrado (y no con un 204 vacío): el frontend necesita su versión.
2. Tras completar, borrar o mover, el frontend guarda esa versión. Para mover guarda también de dónde venía la tarea (lista, tarea padre y posición), porque el backend no guarda un historial.
3. Si pulsas **Deshacer**, envía `POST /api/tasks/{id}/undo` con `{"accion": "completar" | "eliminar" | "mover", "version": ...}`: "deshazlo, **si sigue siendo la versión que yo conozco**". (Para una lista, `POST /api/lists/{id}/undo` con `{"accion": "eliminar", "version": ...}`; desde la fase 7 también `"orden_manual"`, ver «Orden».)
4. El backend comprueba la versión de **todas** las filas que va a tocar. Si coinciden, lo devuelve todo a como estaba, en una transacción. Si alguna ha cambiado (por ejemplo, desde el móvil), responde **409 Conflicto** y no toca nada; el frontend muestra el aviso del spec.

**Cómo sabe el backend qué filas cambió una acción**, sin guardar un historial:

- PostgreSQL usa como "ahora" el inicio de la transacción, así que todas las filas que cambian juntas reciben la misma `actualizada_en`.
- Completar y borrar ponen el mismo `completada_en` o `borrada_en` en la tarea y en las subtareas que cambiaron con ella (y borrar una lista, en la lista y sus tareas). Así se distinguen de las que ya estaban completadas o borradas antes, que se quedan como estaban.
- Como lo borrado solo se marca con `borrada_en`, deshacer un borrado es simplemente quitar esa marca.

También es un **409** cuando lo de alrededor ha cambiado y deshacer rompería una regla: la lista o la tarea padre ya no existen, o una subtarea volvería a pendientes bajo una tarea padre completada.

Los 5 segundos del aviso son cosa de la pantalla. El backend no pone límite de tiempo: la comprobación de versión ya impide deshacer algo que ha cambiado. Las reglas están en `backend/app/servicios/deshacer.py`.

**En el frontend:**

- `componentes/Aviso.tsx` muestra un aviso cada vez, de tres tipos: error con **Reintentar** (se queda hasta cerrarlo), **Deshacer** e informativo (los dos desaparecen a los 5 segundos). Uno nuevo sustituye al anterior.
- En `api/tareas.ts`, cuando el servidor confirma que se ha completado, eliminado o movido una tarea (`onSuccess`), los hooks piden el aviso de Deshacer con la versión de su respuesta. Al pulsarlo, `useDeshacerTarea` envía `/undo` y vuelve a pedir las listas afectadas (en el caso de mover, las dos).
- Deshacer **no es optimista**: espera la respuesta, porque el servidor puede negarse. Con un 409 (o un 404) sale "No se ha podido deshacer" sin **Reintentar**, porque volver a intentarlo daría lo mismo.
- Los menús ⋮ comparten `componentes/Menu.tsx`: abrir y cerrar, teclado y posición. `MenuTarea` (Eliminar y Mover a) y `MenuLista` (Cambiar nombre y Eliminar lista) solo dicen qué opciones tienen. El menú se pinta con `position: fixed` para que la columna, que recorta lo que se sale de ella, no lo corte.
- **Borrar una lista** pasa por `componentes/Confirmacion.tsx`, que dice cuántas tareas principales tiene (sin contar las subtareas, como los contadores). El borrado lo hace `PantallaTareas` (`useBorrarLista`) y no la columna: la columna desaparece al borrar su lista, y el aviso con Deshacer tiene que seguir funcionando.

### Orden (fase 7)

**Dónde se guarda.** Cada tarea y cada lista tiene una `posicion`: el número más pequeño va primero. Cada lista tiene además un `modo_orden`: `"manual"` o `"fecha"`. Pasar a `"fecha"` no toca las posiciones, así que al volver a «Mi orden» las tareas siguen en el orden en que las dejaste.

**Quién ordena.** El backend devuelve las tareas ya ordenadas. Las reglas están en `backend/app/servicios/orden.py`, en funciones puras (no hablan con la base de datos):

- `ordenar_tareas(tareas, modo)`: las tareas principales pendientes, en orden manual (`clave_manual`) o por fecha (`clave_fecha`: día, después hora, las de todo el día detrás y las que no tienen fecha al final; si empatan, decide el orden manual). Cada una va seguida de sus subtareas pendientes, **siempre en orden manual** (decisión de la fase 7). Al final, las completadas, la completada más recientemente primero.
- `recolocar(filas, fila, despues_de)`: pone `fila` justo detrás de otra (o la primera) y numera 0, 1, 2… Sirve igual para tareas y para listas.

**Arrastrar = "ponla detrás de esta".** El frontend no envía números: envía `{"despues_de": id}` (o `null` = la primera), y el backend renumera las **hermanas**: las tareas pendientes de la misma lista con la misma tarea padre (o las listas no borradas). Así una tarea no sale de su lista y una subtarea no sale de su tarea; para eso está **Mover a**. Solo se guardan las filas cuyo número cambia: las demás conservan su versión, y su aviso de Deshacer sigue funcionando.

**Arrastrar en una lista por fecha** (`reordenar_tarea` en `servicios/tareas.py`), en una sola transacción:

1. Las hermanas se ponen en el orden por fecha que se estaba viendo.
2. La lista pasa a `"manual"`.
3. Solo se mueve la tarea arrastrada, y se renumera.

`POST /api/tasks/{id}/reorder` responde con la **lista**, no con la tarea: el frontend necesita su modo y su versión para el aviso «Cambiado a orden manual».

**En el frontend** (7B):

- **Cada tarea con sus subtareas es un grupo.** `componentes/GrupoTareas.tsx` pinta un `<li>` con la fila de la tarea y, dentro, una lista con sus subtareas. Lo que se arrastra es el grupo entero, así que las subtareas viajan con su tarea. Por eso `FilaTarea` ya no es un `<li>`, sino un `<div class="tarea">`.
- **dnd-kit**, por piezas. `<DndContext>` (uno por columna) es la zona de arrastre. Un `<SortableContext>` agrupa las tareas que se reordenan entre sí: uno para las tareas y otro dentro de cada grupo para sus subtareas. `useSortable` hace arrastrable cada `<li>`.
- **Solo entre hermanas.** Mientras arrastras, las filas que no son hermanas de la que mueves se desactivan como destino (`disabled.droppable`, en `GrupoTareas`). Así ni el ratón ni las flechas pueden dejar una subtarea fuera de su tarea.
- **Ratón, dedo y teclado** (`utilidades/arrastre.tsx`):
  - ratón: se arrastra la fila entera, a partir de 5 px de movimiento (un clic sigue abriendo la tarea);
  - dedo: con una pulsación larga de 250 ms;
  - teclado: con el asa **⠿**, que solo se ve al pasar el ratón por la tarea o al llegar a ella con el tabulador.
  
  La tarea desplegada y las completadas no se arrastran.
- **Al soltar**, `reordenar()` (`utilidades/reordenar.ts`) calcula el nuevo orden y `despuesDe`. `useReordenarTarea` (`api/orden.ts`) pinta el cambio al instante con `aplicarOrden`; si la lista estaba por fecha, la pasa también a manual en la caché de las listas. Al responder el servidor, sale el aviso «Cambiado a orden manual» con las posiciones de antes guardadas para Deshacer. Va en su propio archivo porque toca las dos cachés, la de tareas y la de listas.
- **Las columnas** (7C) se arrastran desde su cabecera, a izquierda y derecha. `PantallaTareas` tiene su propio `<DndContext>` para las columnas, y dentro de cada columna sigue el de sus tareas: dnd-kit permite una zona dentro de otra, y cada `useSortable` pertenece a la zona más cercana por encima de él. `useReordenarLista` (`api/orden.ts`) es optimista y no lleva Deshacer, porque el spec no lo pide. Mientras cambias el nombre de una lista, su columna no se arrastra.
- **El orden por fecha** también se calcula en el navegador (`compararPorFecha` en `utilidades/ordenarTareas.ts`): al elegir «Fecha» en el botón ⇅ (`MenuOrden`), la columna se reordena sin esperar al servidor.

**Deshacer el paso a orden manual.** El backend no guarda las posiciones de antes, así que las envía el frontend, como al deshacer **Mover**: `POST /api/lists/{id}/undo` con `{"accion": "orden_manual", "version": ..., "posiciones": {id: posición}}`. Como la lista y las tareas renumeradas cambiaron en el mismo commit, todas tienen la misma `actualizada_en`. Si la lista o **cualquiera** de sus tareas tiene una versión posterior (se ha renombrado, editado, creado, borrado o vuelto a arrastrar algo), responde **409** sin tocar nada. Si no, la lista vuelve a `"fecha"` y las tareas, a sus posiciones. Está en `deshacer_orden_manual` (`servicios/deshacer.py`).

### Icono, color y listas ocultas (fase 8)

- **El color se guarda por su nombre** (`"azul"`), no por su tono (`#3b6fd8`). La paleta fija está en `backend/app/servicios/paleta.py` (`ColorLista`): 10 nombres, y el esquema rechaza cualquier otro con un **422**. El tono de cada nombre lo pone el frontend; así, en el tema oscuro (fase 12), "azul" puede ser otro azul sin tocar la base de datos.
- **Color de una lista nueva:** `siguiente_color()` elige el primero de la paleta que no usa ninguna lista no borrada; si se usan todos, el que menos. Por eso las primeras son azul, morado y naranja, como en el boceto.
- **El icono** es el nombre de un icono de Lucide (`"graduation-cap"`). El backend no conoce el catálogo de iconos, que es cosa del frontend: solo comprueba que el nombre tiene la forma correcta (minúsculas, números y guiones). Por defecto, `"list-checks"`. Si el frontend recibe uno que no conoce, pinta el de por defecto.
- **`visible`:** una lista oculta sigue en `GET /api/lists`, con sus tareas. Es el frontend el que deja de pintarla como columna y la sigue mostrando en el panel izquierdo.
- **El contador `pendientes`** (tareas principales pendientes, sin subtareas) viene en cada lista. El panel lo necesita para las listas ocultas, cuyas tareas no se piden. En el modelo es una **columna calculada** (`column_property`): SQLAlchemy añade al `SELECT` de las listas una subconsulta `count(*)` sobre las tareas, así que todas las listas y sus contadores llegan en una sola consulta. Es `deferred`: solo se calcula cuando se pide (`undefer` en `listar_listas`), no cada vez que una tarea carga su lista.

**En el frontend (8B):**

- **Pantalla:** `PantallaTareas` pinta `PanelIzquierdo` a la izquierda y, a la derecha, solo las listas con `visible: true` como columnas. "Nueva lista" y "Cerrar sesión" están ahora en el panel.
- **El panel** (`componentes/PanelIzquierdo.tsx`) muestra todas las listas: icono (`IconoLista`), nombre, contador y el ojo, que cambia `visible` con `useCambiarLista` (optimista, como cambiar el nombre).
- **De dónde sale cada contador** (`ContadorLista`):
  - lista visible: cuenta sus tareas de la caché con `contarPendientes`, las mismas que pinta su columna (`useTareas` comparte la caché, así que no hay otra petición). Cambia al instante, a la vez que la cabecera de la columna;
  - lista oculta: sus tareas no se piden (`useTareas(id, false)`), y se usa `pendientes`, que manda el servidor. Mover una tarea (o deshacerlo) vuelve a pedir las listas, por si el destino es una lista oculta;
  - al ocultar una lista, `listaConCambios` pone ya en `pendientes` el número de sus tareas, para que el panel no enseñe un instante el número viejo del servidor.
- **El catálogo de iconos** (`utilidades/iconos.ts`): cada icono con su nombre en Lucide, su componente y sus palabras en español. `buscarIconos` busca palabras que empiecen por lo escrito, sin tildes ni mayúsculas; también encuentra por el nombre en inglés. Un nombre que no está en el catálogo se pinta con el icono por defecto (`iconoDe`). Una prueba comprueba que cada nombre es el que usa Lucide.
- **La paleta** (`utilidades/paleta.ts`) repite los nombres del backend; los tonos son variables CSS (`--lista-azul`, `--lista-azul-fondo`…) y `estiloColor()` las aplica.
- **El selector** (`componentes/SelectorIconoColor.tsx`) se abre desde el menú ⋮ de la lista ("Icono y color"). Guarda cada elección al momento y se queda abierto hasta "Hecho". Es modal como `Confirmacion`; la rejilla de iconos es una sola parada del tabulador, y dentro se va con las flechas.
- **Arrastrar columnas con listas ocultas:** se arrastra entre las visibles, pero el cambio optimista coloca la lista entre **todas** con `colocarDespues` (`utilidades/reordenar.ts`), igual que `recolocar` en el backend. Así las ocultas no se desordenan en el panel.
- **Claves de la caché** en su propio archivo (`api/claves.ts`): `tareas.ts` necesita ahora la de las listas, y `listas.ts` ya usaba la de las tareas. Así no se importan el uno al otro.

**Diseño final (8C):**

- **Primera vez:** sin ninguna lista, `PantallaTareas` muestra `PrimeraVez` (ilustración, bienvenida y un campo para crear la primera lista ahí mismo).
- **Estados vacíos:** una columna sin tareas y una columna con todas hechas («¡Todo hecho!») tienen su ilustración. Las ilustraciones (`componentes/Ilustraciones.tsx`) son SVG propios; cada forma lleva una clase y `estilos.css` le da el color con las variables de siempre, así que cambiarán solas con el tema oscuro.
- **Cabecera:** «Viernes, 30 de octubre · 2 tareas para hoy». Cuenta las tareas pendientes con fecha de hoy (también subtareas) de las listas visibles. `useQueries` pide las tareas de todas las columnas con las mismas claves que ellas (`consultaTareas` en `api/tareas.ts`), así que comparte la caché y no hace peticiones de más.
- **Animación al completar** (`FilaTarea`): al marcar una tarea, la casilla se llena de verde con un pequeño "pop" y la fila se desvanece durante 350 ms (`DURACION_COMPLETAR`, la misma cifra que `--duracion-completar` en CSS). Solo **después** se envía el cambio y la tarea pasa a Completadas: si se enviara antes, la fila se iría al instante a una sección plegada y la animación no se vería. Un segundo clic durante la animación la cancela sin enviar nada. Con el ajuste del sistema "reducir movimiento" (`prefiereMenosMovimiento`, en `utilidades/movimiento.ts`), se completa al momento.
- **Subtareas de una favorita:** se pintan también en amarillo con la clase `tarea--padre-favorita`, distinta de `tarea--favorita`, porque no son favoritas (no cambia ningún dato). `Columna` mira en sus tareas si la tarea padre es favorita y se lo pasa a `FilaTarea` (`padreFavorita`). Si la subtarea está vencida, el rojo gana: en `estilos.css` la regla de vencida va después.
- **Subtareas dentro de la tarea desplegada** (8D): `GrupoTareas` prepara la lista de subtareas (con su `SortableContext`) y, si la tarea está desplegada, se la pasa a la fila (`subtareas`) en vez de pintarla debajo. `DetalleTarea` la pone bajo «Subtareas», encima de «Añadir subtarea». Como sigue estando dentro del mismo `<li>` del grupo, las subtareas se pueden seguir arrastrando.
- **Iconos de Lucide** también en la estrella (rellena si es favorita), los menús ⋮ y ⇅, la fecha (calendario) y la flecha de Completadas. La casilla de hecha sigue siendo un `<input type="checkbox">`, pintado redondo con CSS (`appearance: none`).

### Favoritas y buscador (fase 9)

**Por qué Favoritas pregunta al servidor.** El navegador solo tiene en su caché las tareas de las listas visibles (las de las ocultas no se piden). Favoritas incluye también las listas ocultas, así que pregunta al backend. Las reglas están en `backend/app/servicios/vistas.py`.

- **`GET /api/tasks/favorites`** (`listar_favoritas`): las tareas con `favorita` de todas las listas. Primero las pendientes y después las completadas; dentro de cada grupo, por `favorita_en`, de la más reciente a la más antigua (spec, «Orden: Favoritas»).
- Hasta la 9D hubo también **`GET /api/tasks/search`**, que buscaba en el servidor con `unaccent` (migración 0007). Se quitó cuando el buscador pasó a filtrar en el navegador. La migración 0007 se queda: las migraciones son la historia de la base de datos, y la extensión encendida no molesta.
- Favoritas deja fuera lo borrado (tareas borradas y tareas de listas borradas) y responde con `TareaEncontrada`: los campos de siempre más `padre_titulo`, para que una subtarea muestre «de: …» sin pedir su lista. El título del padre sale en la misma consulta, uniendo la tabla `tareas` consigo misma (`aliased`).

**En el frontend (9B):**

- **La pantalla, en la dirección** (`utilidades/navegacion.ts`). `useVista()` lee la parte `#…` de la dirección (`#favoritas`; sin nada, Tareas) con `useSyncExternalStore`, igual que el reloj. `irA(vista)` añade una entrada al historial con `history.pushState` y avisa con un evento `popstate`, el mismo que lanza el navegador con Atrás y Adelante. La parte `#…` nunca llega al servidor, así que ni Caddy ni el backend se enteran. Al caducar la sesión, la dirección no cambia: al volver a entrar se ve la misma pantalla.
- **`PantallaTareas`** pinta el panel y, a su derecha, las columnas o la vista Favoritas (`componentes/VistaFavoritas.tsx`), según `useVista()`.
- **El panel** tiene arriba los botones Tareas y Favoritas (el de la pantalla actual, con `aria-current="page"`). Favoritas lleva el número de favoritas **pendientes**. Sale de la misma consulta que la vista (`useFavoritas`), así que abrirla no hace otra petición.
- **Una vista = una lista de tareas de varias listas.** `VistaTareas` separa pendientes y «Completadas (n)» sin cambiar el orden del servidor, y no pinta las tareas cuya lista ya no está (por ejemplo, la acabas de borrar). Cada tarea es una `TareaSuelta`: la `FilaTarea` de siempre, con una etiqueta de su lista (`lista`) y con los hooks de **su** lista (`useCambiarTarea(tarea.lista_id)`…), porque en una vista cada tarea puede ser de una lista distinta. Al desplegarla, pide las tareas de su lista (`useTareas`) para enseñar sus subtareas dentro, sin arrastrar.
- **Las cachés de las vistas.** Las claves empiezan todas por `"vistas"` (`claveVistas`, en `api/claves.ts`). Los hooks de las tareas (`api/tareas.ts`) hacen el cambio optimista en la caché de su lista **y** en todas las vistas (`cambiarEnVistas`, en `api/vistas.ts`). Si el servidor falla, deshacen las dos cosas (`volverAtras`), y al terminar vuelven a pedir las dos (`recargar`). En Favoritas, quitar la estrella saca la tarea al instante (`cambiarEnVista`). Poner una estrella desde una columna no la añade al instante: sale cuando responde el servidor, porque hasta entonces no se sabe en qué sitio va. Para que las mismas reglas valgan en las columnas y en las vistas, `aplicarReglas` es la parte de `cambiarEnLista` que no ordena.
- **En las pruebas**, el backend de mentira (`pruebas/backendFalso.ts`) responde `[]` a `/api/tasks/favorites`, salvo que la prueba pida `{ conVistas: true }`. El panel pide siempre las favoritas para su contador, y así las pruebas de antes no tienen que ocuparse de eso. Después de cada prueba, la dirección vuelve a `/` (`pruebas/preparar.ts`).

**El buscador (9D).** Al principio (9C), el buscador abría una pantalla de resultados que preguntaba al servidor, también por las listas ocultas. En la 9D se cambió: ahora **filtra la pantalla en la que estás**, en el navegador, y la búsqueda del backend se quitó.

- **El campo** (`componentes/Buscador.tsx`) está en la cabecera, arriba a la derecha, en Tareas y en Favoritas, con la X y Escape para borrarlo. La cabecera es una sola para las dos pantallas (solo cambian su título y su subtítulo).
- **Lo escrito va con la pantalla.** `PantallaTareas` guarda `{ vista, texto }`. Si la vista actual ya no es la de la búsqueda (has pulsado Atrás), el texto es "". Al pulsar Tareas o Favoritas en el panel también se borra (`onPantalla`).
- **Cómo se filtra** (`utilidades/filtro.ts`). `coincide(titulo, buscado)` compara sin mayúsculas ni tildes con `normalizar` (`utilidades/texto.ts`, la misma que usa el buscador de iconos). En Tareas, cada `Columna` filtra sus grupos con `filtrarGrupos`: si coincide la tarea, se ve con todas sus subtareas; si solo coincide una subtarea, se ve su tarea con solo las subtareas que coinciden. La tarea desplegada siempre se ve entera, para que no desaparezca mientras la editas. En Favoritas, `VistaTareas` filtra cada favorita por su título.
- **Lo que no cambia al buscar:** las columnas visibles siguen en su sitio, aunque no tengan coincidencias (enseñan «Ninguna tarea contiene…», `SinCoincidencias`). Los contadores cuentan todas las tareas. «Completadas (n)» cuenta solo las que coinciden y sigue plegada.
- **Mientras buscas, las tareas no se arrastran.** El orden se calcula con las hermanas que se ven, y con tareas escondidas no se sabe dónde va de verdad. Las columnas sí se arrastran.
- **No hace falta el servidor ni esperar.** Las tareas de las columnas y de Favoritas ya están en la caché. Filtrarlas es instantáneo, así que se filtra con cada tecla.

### Calendario (fase 10)

**De dónde salen las tareas.** El calendario solo enseña tareas pendientes con fecha de las listas **visibles**, y esas ya están en la caché del navegador (son las de las columnas). Por eso no hay dirección nueva en el backend: el calendario las filtra en el navegador, como el buscador de la 9D. Además, al completar una tarea o al ocultar una lista, el calendario cambia al instante, porque comparte la caché (10B).

**En el frontend (10A):**

- **La pantalla, en la dirección:** `#calendario` (`utilidades/navegacion.ts`). El panel tiene arriba el selector **Tareas | Calendario** (`BotonSelector`) y, debajo, Favoritas.
- **Lo que se ve** lo guarda `PantallaTareas` (`EstadoCalendario`: el modo, `"mes"` o `"semana"`, y un día de referencia), porque lo usan la cabecera (`TituloCalendario`, `BotonesCalendario`) y la rejilla (`VistaCalendario`), las tres en `componentes/VistaCalendario.tsx`. Se ve el mes o la semana de ese día. El día es `null` hasta que pulsas ‹ o ›: entonces es hoy (del reloj de la app, `useAhora`), y a medianoche el calendario pasa solo al día siguiente. **Hoy** vuelve a `null`. No se guarda en la dirección: al recargar, vuelves al mes de hoy.
- **La rejilla** es una `<table>`: `rejillaDelMes` (`utilidades/calendario.ts`) da las semanas de lunes a domingo, rellenas con los días de los meses de al lado (noviembre de 2026: del 26 de octubre al 6 de diciembre). Cada casilla (`componentes/DiaCalendario.tsx`) enseña el número y lleva escondido el día entero para el lector de pantalla. Hoy, con el número en un círculo verde y `aria-current="date"`.
- **La cabecera** es la de siempre: en el calendario, los botones ‹ Hoy › van a la izquierda del buscador (`cabecera__acciones`).

**Las tareas en el mes (10B):**

- **`useTareasDeListas(visibles)`** (`api/tareas.ts`) junta las tareas de las listas visibles con `useQueries`, con las mismas claves que las columnas. La usa también la cabecera de Tareas («2 tareas para hoy»).
- **`tareasPorDia`** (`utilidades/calendario.ts`) se queda con las pendientes con fecha (también subtareas) de los días de la rejilla, también los de los meses de al lado, y de las que contienen lo buscado (`coincide`, de `utilidades/filtro.ts`). Las agrupa por día y, en cada día, las ordena como la vista de día del spec: por hora y las de todo el día al final; si empatan, por el orden de las listas y su posición.
- **Cada tarea es una etiqueta** (`componentes/EtiquetaCalendario.tsx`): fondo del color de su lista (`estiloColor`), su icono, la hora y el título cortado con «…». El título entero, al pasar el ratón. Vencida (`estaVencida`), con el texto en rojo.
- **Días llenos** (`repartirDia`): caben 3 etiquetas (`ETIQUETAS_MES`). Con más, se ven 2, y el resto como iconos de colores (como mucho 4) y «+N», que cuenta todas las que no se ven. El lector de pantalla oye «3 tareas más: …» con sus títulos.

**La vista de semana (10C):**

- **Mes | Semana** en la cabecera, a la derecha de ‹ Hoy ›. El elegido lleva `aria-pressed="true"`.
- **Cambiar de modo no cambia el día de referencia.** Desde el mes de hoy, Semana enseña la semana de hoy; desde otro mes (‹ › ponen el día 1), la semana que contiene su día 1. Al volver a Mes, se ve el mes de ese día.
- **‹ ›** suman o restan un mes (`sumarMeses`, al día 1) o 7 días (`sumarDias`).
- **La rejilla** es la misma tabla con una sola fila: `semanaDe(dia)` da sus siete días y `lunesDe(dia)` su lunes. Las casillas son altas y caben 10 etiquetas (`ETIQUETAS_SEMANA`); con más, el mismo «+N». En la semana no hay días «de otro mes» en gris.
- **El título** («9–15 nov 2026», «30 nov – 6 dic 2026») sale de `Intl.DateTimeFormat.formatRange`, que junta solo el mes y el año cuando se repiten (`tituloSemana`); el lector de pantalla oye el largo, «9–15 de noviembre de 2026» (`nombreSemana`).

**La vista de día (11B):**

- **Abrir un día.** En cada casilla, el número es un botón (para el teclado, con `aria-expanded`); con el ratón vale toda la casilla, porque el clic «sube» hasta el `<td>`, que es el que lo abre. El día abierto va en `EstadoCalendario.abierto` y se marca con un borde verde (`dia--abierto`). Cambiar de mes, de semana o de modo no lo cierra; se cierra con la X.
- **El panel** (`componentes/PanelDia.tsx`) va a la derecha de la rejilla (`calendario__cuerpo`): el día («Viernes, 13 de noviembre», `textoHoy`), cuántas tareas tiene y las tareas. Son las mismas que la casilla y en el mismo orden (`tareasPorDia` de ese día solo), cada una como en Favoritas (`TareaSuelta`). Las subtareas llevan «de: …» con el título de su tarea padre, que se busca entre las mismas tareas de la caché.
- **El buscador** también lo filtra, salvo la tarea desplegada, que se sigue viendo mientras la editas (como en Favoritas). Sin tareas, «Nada para este día»; si es el buscador el que las esconde, «Ninguna tarea contiene «…»».
- Al abrir otro día, el panel empieza de cero (`key={dia}`): ninguna tarea desplegada.

**Crear tareas desde el día (11C):**

- **La caja «Nueva tarea para este día»** (`componentes/NuevaTareaDia.tsx`) va arriba del panel: el título, el desplegable **Lista** y **Añadir**. Se crea con Enter o con el botón.
- **Solo listas visibles** (decisión 30), para que la tarea salga en la casilla, en el panel y en su columna. Por defecto, la primera; la última elegida se guarda en `EstadoCalendario.lista` y se recuerda al abrir otros días, hasta recargar. Si esa lista deja de estar visible, se vuelve a la primera. Sin ninguna visible, la caja pide que muestres alguna.
- **`useCrearTarea`** (`api/tareas.ts`) acepta `fecha` en `NuevaTarea` y la envía en el `POST /api/tasks` (11A). La tarea nace con esa fecha y sin hora. No es optimista, como en las columnas: aparece cuando el servidor responde y se recargan las tareas de su lista.
- **Título vacío** (o solo espacios): no se envía nada. **Si el servidor falla**, el aviso de siempre con Reintentar.
- Tras añadirla, el campo se vacía y el cursor vuelve a él (`useRef` + `focus()`), para escribir otra seguida.

### Ajustes (fase 12)

**Dónde se guardan (12A).** En la tabla `ajustes`, que tiene **una sola fila**: la app es de un solo usuario, y así los ajustes son iguales en todos los dispositivos (spec). La fila siempre tiene `id = 1`, y un `CHECK (id = 1)` impide que PostgreSQL guarde otra. La crea la migración 0008; si faltara (las pruebas vacían las tablas antes de cada una), `obtener_ajustes` (`backend/app/servicios/ajustes.py`) la crea con `INSERT … ON CONFLICT DO NOTHING`, que no falla aunque dos peticiones lleguen a la vez.

| Campo | Valores | Al empezar |
| --- | --- | --- |
| `tema` | `"claro"`, `"oscuro"`, `"automatico"` | `"automatico"` (spec) |
| `idioma` | `"es"`, `"en"` | vacío: sin elegir |
| `zona_horaria` | un nombre del catálogo de zonas horarias (IANA), como `"Europe/Madrid"` | vacía: sin elegir |

- **Vacío = sin elegir** (decisión 33). La primera vez que se abre la app, el frontend guarda el idioma y la zona del navegador. Una vez elegidos, no vuelven a vacío: un `PATCH` con `null` es un **422**.
- **`GET /api/settings`** y **`PATCH /api/settings`**, sin id en la dirección (como `/api/session`: es "mis ajustes"). Están detrás del portero, como listas y tareas: sin sesión, **401**. El `PATCH` cambia solo lo que se envía, como en las listas.
- **Comprobaciones (422).** El tema y el idioma son `Literal` en el esquema (`esquemas/ajustes.py`). La zona la comprueba `comprobar_zona` contra `zoneinfo.available_timezones()`, el catálogo de zonas que trae Python. Ese catálogo lo da el sistema o, si no lo tiene, la librería `tzdata`, que está en `requirements.txt` para no depender de la imagen de Docker.

**La pantalla Ajustes (12B).** `#ajustes` en la dirección (`utilidades/navegacion.ts`), con su botón en el pie del panel, encima de «Cerrar sesión». La pinta `PantallaTareas` como las demás vistas (`componentes/VistaAjustes.tsx`), con la cabecera de siempre pero sin buscador: ahí no hay tareas. `api/ajustes.ts` tiene `useAjustes` (lee) y `useCambiarAjustes` (optimista: cambia la caché al momento y, si el servidor falla, vuelve atrás y sale el aviso con Reintentar). Cada opción es un botón de radio dentro de un `<fieldset>`, y se guarda al elegirla.

**El tema (12B)** (`utilidades/tema.ts`):

- **Todo color es una variable.** `estilos.css` define el tema claro en `:root`, y `:root[data-tema="oscuro"]` cambia solo las variables. Para eso, los colores que estaban escritos a mano (el blanco sobre los botones verdes, el aviso de abajo, el fondo de las ventanas…) pasaron a variables nuevas: `--sobre-verde`, `--verde-hover`, `--sobre-error`, `--error-hover`, `--error-fondo`, `--hover-fondo`, `--aviso-*` y `--fondo-modal`. En oscuro, el verde y los colores de las listas son más claros, para leerse sobre el fondo oscuro; por eso el texto de los botones verdes pasa a ser oscuro. Todos los pares de texto y fondo pasan el contraste mínimo de WCAG (4,5:1). `color-scheme: dark` hace que también se oscurezcan las barras de desplazamiento y los desplegables del navegador.
- **`data-tema` en `<html>` siempre es `"claro"` u `"oscuro"`.** «Automático» se convierte en uno de los dos con `matchMedia("(prefers-color-scheme: dark)")`, y `useTema` escucha el evento `change`: si el sistema cambia, la app también. Así el CSS tiene un solo bloque oscuro, en vez de repetirlo dentro de un `@media`.
- **Quién lo aplica:** `App.tsx`, con el tema de los ajustes. Antes de iniciar sesión, o mientras llegan, usa el que recuerda este navegador (`localStorage`, clave `private-tasks.tema`, decisión 35); cada vez que se aplica uno, se recuerda.
- **Sin destello al abrir.** Un pequeño script dentro de `index.html` aplica el tema recordado antes de que cargue la app. Sin él, al abrirla en oscuro se vería un instante en blanco.

**El idioma (12C)** (`utilidades/idioma.ts`, `traducciones/en.json`):

- **Dos archivos de textos con las mismas claves.** `traducciones.test.ts` comprueba que `en.json` tiene exactamente las claves de `es.json`, ninguna vacía y con los mismos huecos (`{{nombre}}`). Si falta una, la prueba falla; y si se escapara, i18next enseñaría la de español (`fallbackLng`).
- **Qué idioma se usa**, igual que el tema: el de Ajustes; si no hay sesión o aún no se ha elegido, el que recuerda este navegador (`private-tasks.idioma`); si no hay, el del navegador (`idiomaDelNavegador`: el primero de `navigator.languages` que sea español o inglés, de cualquier país; si ninguno, inglés). `i18n.ts` empieza con ese, y `useIdioma` (en `App.tsx`) cambia al de Ajustes con `i18n.changeLanguage` y pone `<html lang>`.
- **La primera vez** (idioma vacío en el servidor), `useCompletarAjustes` (`api/ajustes.ts`) guarda el que se está usando (decisión 33). Lo intenta una vez cada vez que se abre la app y, si falla, no saca aviso: lo volverá a intentar la próxima vez. En la 12D hará lo mismo con la zona horaria.
- **Todo cambia sin recargar.** Los componentes que usan `useTranslation` se vuelven a pintar al cambiar de idioma, y las fechas y horas también, porque `Intl` recibe `i18n.language` («Friday», «Mon, Dec 14», «6:00 PM»).
- **Los nombres de los idiomas no se traducen**: «Español» y «English», cada uno con su `lang`, para que quien no entiende el otro idioma encuentre el suyo.
- **En las pruebas**, el navegador de mentira prefiere inglés; `pruebas/preparar.ts` le hace preferir español (como están escritas las pruebas) y vuelve a español después de cada prueba.
- **Lo que sigue en español:** las palabras con las que se buscan los iconos (`utilidades/iconos.ts`). En inglés se encuentran por su nombre de Lucide, que ya es inglés.

**La zona horaria (12D)** (`utilidades/zona.ts`):

- **Para qué sirve:** solo para saber qué día y qué hora es *ahora* (y con eso, «Hoy», «Mañana» y qué está vencido). Las fechas de las tareas son «de reloj» y no cambian al cambiar la zona.
- **Dónde vive:** fuera de React, en `zona.ts`, porque la lee el reloj de la app (`utilidades/reloj.ts`), que también está fuera. `zonaHoraria()` da la de Ajustes o, si no hay (sin sesión, mientras llegan, sin elegir), la de este dispositivo. `useZonaHoraria` (en `App.tsx`) la pone con `ponerZonaHoraria`, que avisa a quien escucha (`alCambiarZona`). El reloj escucha, y así **«hoy», las vencidas, la cabecera y el calendario cambian al momento**, sin esperar a la siguiente vuelta del temporizador. `fechas.ts` sigue ofreciendo `zonaHoraria` para quien ya la importaba de ahí.
- **La primera vez** (zona vacía en el servidor), `useCompletarAjustes` guarda la de este dispositivo, en un `PATCH` aparte del idioma: si el servidor rechazara la zona, el idioma se guarda igual.
- **El desplegable** (`SelectorZona`, en `VistaAjustes.tsx`) tiene todas las zonas de `Intl.supportedValuesOf("timeZone")`, más «UTC», que Intl no trae, y la elegida y la del dispositivo si faltaran (`listaDeZonas`). Cada una se lee como «America/New York (GMT-05:00)» (`nombreDeZona`); el desfase de ahora, que cambia con el horario de verano, sale de `Intl` con `timeZoneName: "longOffset"`. Al lado, «Usar la de este dispositivo (…)», solo si no es ya esa (decisión 34). Debajo, «Ahora allí: …», del reloj de la app, para comprobar que la zona es la buena.
- **El servidor conoce todas las del navegador:** las 419 de `Intl` (con «UTC») están en el catálogo de `zoneinfo` del backend, comprobado al construir la 12D.

**Dispositivos conectados (12E):**

- **Cada dispositivo es una fila de `sesiones`** (fase 2), con su User-Agent (`dispositivo`), cuándo entró y su último uso. `/api/sessions` (en plural, `rutas/sesiones.py`) es la lista; `/api/session` (en singular) sigue siendo «mi sesión».
- **`GET /api/sessions`** (`listar_sesiones`, en `servicios/acceso.py`): las que no han caducado, la usada más recientemente primero. Este dispositivo suele ir el primero, porque el portero acaba de renovarlo. Cada una lleva `actual` (¿es la de quien pregunta?), y nunca el código de la cookie ni su huella. Las rutas reciben la sesión del portero (`requerir_sesion`) para saber cuál es la actual.
- **`DELETE /api/sessions/{id}`** borra esa fila (**404** si no existe o ya caducó). Si es la de este mismo dispositivo, también borra la cookie, como «Cerrar sesión». **`DELETE /api/sessions/others`** borra todas menos esta (decisión 32), también las caducadas, que ya no servían. `/others` va antes que `/{id}` en el código, porque FastAPI prueba las direcciones en orden.
- **El dispositivo cerrado se entera solo:** su cookie ya no corresponde a ninguna fila, así que en su siguiente petición recibe un **401** y vuelve al inicio de sesión con «Tu sesión ha caducado» (fase 2).
- **En el frontend** (`componentes/DispositivosConectados.tsx`, `api/dispositivos.ts`): cada dispositivo, con su nombre, su último uso y «Cerrar sesión». Este lleva la pastilla «Este dispositivo» y no tiene botón: para salir de él ya está el del panel. «Cerrar las demás sesiones» pide confirmación (`Confirmacion`) diciendo cuántas son. Los dos cierres son optimistas, con Reintentar si fallan y sin Deshacer, porque una sesión cerrada no se puede recuperar.
- **El nombre** («Chrome en Windows», `utilidades/dispositivo.ts`) sale del User-Agent buscando unas palabras clave, sin librería. El orden importa: Edge, Opera y Samsung Internet dicen también «Chrome», Android dice «Linux» y el iPhone dice «Mac OS X». El texto completo se ve al pasar el ratón sobre el nombre.
- **El último uso**: «Activo ahora» si fue hace menos de 5 minutos; si no, «Último uso: 27 nov 2026, 10:00», en la zona horaria de la app. Es un instante en UTC, no una fecha «de reloj» como las de las tareas, así que sí se convierte a la zona.

### La tarea desplegada: plegar al pulsar fuera y fechas rápidas (fase 15E)

- **Pulsar fuera** (`utilidades/pulsarFuera.ts`, usado en `FilaTarea`). `usePulsarFuera(abierta, …)` escucha en el documento mientras la tarea está desplegada. Cuenta el **clic**, y solo si el dedo o el ratón se **apoyó** fuera: deslizar, desplazar o arrastrar no la pliegan, ni seleccionar texto y soltar fuera.
- **Qué es «dentro»:** toda la fila (casilla, estrella y ⋮ incluidos) y su ventana «Fecha y hora». La ventana está en `<body>`, fuera de la fila en el HTML, pero es su hija en React, y los eventos de React suben por los componentes: un `onPointerDown` en la fila se entera de los dos.
- **Quién pliega:** `FilaTarea` avisa a `DetalleTarea` por su `ref` (`useImperativeHandle`), porque es quien sabe qué hay escrito: guarda y pliega, o no hace nada si hay una subtarea a medias.
- **Al pulsar otra tarea**, esa se abre antes de que la primera se entere. Por eso `onPlegar` solo cierra si la abierta sigue siendo ella (`actual === id ? null : actual`).
- **La descripción** se envía ya sin líneas vacías alrededor (`sinLineasVaciasAlrededor`, en `utilidades/texto.ts`). El cuadro se limpia 300 ms después de salir de él: si encogiera al momento, el botón de debajo se movería entre apoyar y soltar, y el clic se perdería. Las descripciones antiguas no se cambian en el servidor hasta que las edites, pero la fila ya las enseña limpias.

### Móvil, instalable y sin conexión (fase 14)

**Qué es «móvil» (14A).** Una pantalla de menos de 768 px de ancho (decisión 41), sea cual sea el aparato. El mismo número está en dos sitios: el `@media (max-width: 767px)` de `estilos.css`, que cambia el aspecto, y `CONSULTA_MOVIL` en `utilidades/pantalla.ts`, para lo que el CSS no puede hacer. `useEsMovil()` pregunta con `matchMedia` y se suscribe con `useSyncExternalStore` (como el reloj): al girar el móvil o estrechar la ventana, la pantalla cambia sola. El navegador de las pruebas no tiene `matchMedia`, así que allí es escritorio, y las pruebas del móvil (`pantallas/Movil.test.tsx`) le ponen uno de mentira.

**Una lista cada vez (14A).** Las columnas son las de siempre, en la misma fila con desplazamiento horizontal. En el móvil, el CSS hace cada columna casi tan ancha como la pantalla (la siguiente asoma, como en el boceto) y añade **`scroll-snap`**: al soltar el dedo, el navegador "encaja" la columna más cercana, y `scroll-snap-stop: always` impide saltarse una con un deslizamiento rápido. Deslizar es del navegador: no hay librería ni código de gestos.

- **Qué columna se ve.** `PantallaTareas` escucha el `scroll` de la fila (solo en el móvil) y lo convierte en un número con `columnaActual(desplazado, paso, total)`: el paso es lo que hay de una columna a la siguiente, medido en pantalla. Con ese número, la cabecera enseña la lista que se ve.
- **Ir a una columna** (un punto o una lista del menú): `irAColumna` guarda a cuál ir y, cuando las columnas ya están en pantalla (si venías de Favoritas, aún no lo están), un efecto la trae con `scrollIntoView`. Con «reducir movimiento», sin animación.
- **La cabecera del boceto** (`componentes/CabeceraMovil.tsx`): ☰, la lista que se ve (su icono y su nombre, en el `<h1>`), un punto por lista visible (el de la que ves, con `aria-current`) y la lupa, que abre el `Buscador` de siempre a todo el ancho. La flecha ← lo cierra y borra la búsqueda. En las demás pantallas, su título; en Ajustes, sin lupa. Lleva `key={vista}`: al cambiar de pantalla, la lupa vuelve a estar cerrada.
- **La columna en el móvil** no repite su icono ni su nombre (están arriba): su cabecera es «4 pendientes · Orden manual» con ⇅ y ⋮. El nombre sigue ahí, escondido, para el lector de pantalla. **No se arrastra** (decisión 39: `useSortable({ disabled })`, sin asa): deslizar el dedo de lado cambia de lista. Las tareas sí, con la pulsación larga de siempre (250 ms), que no choca con deslizar porque un dedo que se mueve antes de tiempo cancela el arrastre.

**El panel como menú (14A).** En el móvil, `PanelIzquierdo` solo existe mientras el menú está abierto. Con `onCerrarMenu`, el mismo panel se pinta como ventana (`role="dialog"`) que entra desde la izquierda sobre un fondo oscuro. Se cierra con su X, con Escape, tocando el fondo o al elegir una pantalla; el foco empieza en la X, no sale del menú con Tab y, al cerrar, vuelve a ☰. Con `onIrALista`, el nombre de cada lista **visible** es un botón que lleva a su columna (decisión 43); las ocultas no tienen columna a la que ir.

**Calendario, Favoritas y Ajustes en el móvil (14B).** Lo justo para que quepan sin desplazamiento lateral (decisión 40):

- **El mes**: siete columnas de unos 50 px. Ahí una etiqueta con texto no deja leer nada, así que en el móvil no cabe ninguna (`ETIQUETAS_MOVIL = 0`, en `utilidades/calendario.ts`): `repartirDia` manda todas las tareas al "resto", y la casilla enseña sus iconos de colores y «+N». Para leerlas, se abre el día.
- **La semana**, en filas: la misma tabla, pero el CSS convierte la fila de siete casillas en siete filas (`display: block` y `grid`), con «LUN 30» a la izquierda y las etiquetas a la derecha. Ese «LUN» es `nombreCorto`, que `DiaCalendario` pinta siempre dentro del botón del día y el CSS solo enseña aquí.
- **La vista de día** (`PanelDia`) ocupa toda la pantalla (`position: fixed`) y se porta como ventana: `role="dialog"`, el foco empieza en la X, Tab no sale de ella y Escape la cierra. Va por debajo del aviso de abajo, para que el Deshacer de una tarea completada ahí se vea. Al cerrarla (en el móvil y en el ordenador), el foco vuelve al número del día.
- **La trampa de foco** del menú y de la vista de día es la misma (`utilidades/foco.ts`): `atraparFoco` y `escapeParaLaVentana`, que no cierra la ventana si Escape ya lo ha usado otra cosa de dentro (un menú ⋮, que lo marca con `preventDefault`) o si se pulsó en un campo de texto.
- **Ajustes**: el desplegable de la zona, a todo el ancho. Favoritas ya cabía (una sola tarjeta).

**Instalable (14C).** Chrome ofrece «Instalar app» cuando la web tiene un **manifiesto**, un **service worker** y HTTPS. Los dos primeros los crea `vite-plugin-pwa` al compilar (`vite.config.ts`); el HTTPS ya lo ponía Caddy.

- **El manifiesto** (`manifest.webmanifest`, enlazado desde `index.html` al compilar): nombre «Private Tasks», `display: "standalone"` (ventana propia, sin barra del navegador), `start_url: "/"`, el verde de la app y los iconos. Los iconos salen de `public/icono.svg` (la ✓ del panel): uno normal con esquinas redondas y otro *maskable*, con fondo verde entero y margen, que Android recorta en círculo sin comerse la ✓. Se crearon una vez (`pwa-assets.config.ts`) y van en el repositorio.
- **El service worker** (`sw.js`, hecho con Workbox): al instalarse guarda en el móvil ("precaché") el HTML, el JS, el CSS, los iconos y la letra (solo los alfabetos latinos): 14 archivos, unos 675 KB. Cualquier dirección de la app abre `index.html` desde ahí, también sin red. **`/api` queda fuera** (`navigateFallbackDenylist`): los datos no los guarda el service worker, sino TanStack Query (14D). En desarrollo está apagado.
- **Caddy no cambia.** `sw.js` y el manifiesto están fuera de `/assets`, así que ya se servían con `no-cache` (el navegador pregunta siempre si han cambiado), y Caddy ya conoce el tipo `application/manifest+json`.
- **Versiones nuevas** (decisión 38): `registerType: "prompt"`. Al abrir la app (y cada hora, si se queda abierta), el navegador mira si `sw.js` ha cambiado. Si sí, instala el nuevo, pero lo deja **esperando** mientras la versión vieja esté en uso. `AvisoActualizar` (con `useRegisterSW`, montado en `main.tsx` para que salga también antes de entrar) enseña arriba «Hay una versión nueva · Actualizar»; al pulsarlo, el nuevo toma el control y la página se recarga. «Ahora no» lo esconde hasta la próxima vez.
- **En las pruebas**, el navegador de mentira no tiene service worker: `virtual:pwa-register/react` se sustituye por `pruebas/registroFalso.ts` (alias en `vite.config.ts`), con el que cada prueba dice si hay una versión nueva.

**Sin conexión (14D).** El service worker (14C) solo guarda los archivos de la app; los datos los guarda TanStack Query.

- **La copia del aparato** (`api/persistencia.ts`): `PersistQueryClientProvider` (en `main.tsx`) recupera la caché de **IndexedDB** al abrir la app y la vuelve a guardar con cada cambio (como mucho una vez por segundo), con `idb-keyval`. Se guarda toda consulta **con datos**, aunque su última recarga fallara; si no, al usar la app sin conexión la copia se iría vaciando. No se guardan los dispositivos, ni la sesión si no la hay. Dura 30 días (`maxAge`), como la sesión, y lleva una versión (`buster`) para tirar las copias viejas si cambia la forma de los datos. Al cerrar la sesión o si caduca, `olvidarSesion` la borra: en el aparato no quedan tareas.
- **En memoria, sin fecha de caducidad** (`gcTime: Infinity`, `TIEMPO_EN_MEMORIA`). Lo que nadie mira se queda en memoria mientras la app esté abierta, porque lo que se tira de la memoria se tira también de la copia. No puede ser 30 días: TanStack lo cuenta con `setTimeout`, y un `setTimeout` de más de unos 24,8 días se cumple al momento. Así se tiraba lo recuperado nada más llegar.
- **¿Hay conexión?** (`api/conexion.ts`): no la hay si `navigator.onLine` es falso o si la última petición no llegó al servidor (fetch falló, o Caddy respondió 502, 503 o 504; decisión 42). `cliente.ts` lo apunta tras cada petición, y vuelve a haber conexión cuando una sale bien. `useSinConexion()` avisa a la pantalla (con `useSyncExternalStore`, como el reloj). Además, `main.tsx` le dice a TanStack si hay red al arrancar (`onlineManager.setOnline(navigator.onLine)`): sin red, lo que no está en la copia queda "en pausa" en vez de pedirse y fallar.
- **Solo lectura:** cada sitio que cambia algo pregunta `useSinConexion()`. Se esconden «Añadir tarea», «Nueva lista», los menús ⋮ y ⇅ y «Añadir subtarea»; se desactivan la casilla, la estrella, el ojo, «Cerrar sesión», las pastillas de fecha y hora, la caja del día y todo Ajustes (un `<fieldset disabled>` desactiva de una vez lo que lleva dentro); el título y la descripción pasan a `readOnly`; y no se arrastra nada. Se sigue pudiendo cambiar de lista, abrir el menú, Favoritas y el calendario, buscar, desplegar una tarea para leerla y abrir Completadas. Por si algo se escapa, los cambios llevan `networkMode: "always"`: sin red fallan al momento, con el aviso de siempre, en vez de quedarse esperando.
- **El aviso** (`AvisoSinConexion`, encima de la cabecera): «Sin conexión · Solo puedes ver tus tareas», con **Reintentar** (vuelve a pedir lo que se ve). Se va solo al volver la conexión. Con datos de la copia, los errores al recargar no se enseñan en cada columna (`isError && !data`): ya lo dice el aviso.
- **Servidor inaccesible y nada guardado** (`PantallaSinServidor`): si no hay sesión en la copia y el servidor no contesta (error) o no hay red (la pregunta queda "en pausa"), `App.tsx` enseña «No se puede conectar con el servidor» a pantalla completa, con Reintentar. Mientras se lee la copia (`useIsRestoring`), «Cargando…».
- **Las favoritas** se piden siempre desde `PantallaTareas`, también en el móvil con el menú cerrado, para que entren en la copia.

## 5. Cómo se guardan los datos (resumen)

```
 listas                          tareas
 ┌───────────────────┐           ┌──────────────────────────────┐
 │ id (UUID)         │◀──────────│ lista_id                     │
 │ nombre            │           │ id (UUID)                    │
 │ icono, color      │     ┌────▶│ tarea_padre_id (o vacío)     │
 │ posicion          │     └─────│   (una subtarea apunta a     │
 │ visible           │           │    su tarea padre)           │
 │ modo_orden        │           │ titulo, descripcion          │
 │ actualizada_en    │           │ fecha, hora (de reloj)       │
 │ borrada_en        │           │ favorita, favorita_en        │
 └───────────────────┘           │ completada, completada_en    │
                                 │ posicion                     │
                                 │ actualizada_en, borrada_en   │
 ajustes (1 fila)    sesiones    └──────────────────────────────┘
 ┌────────────────┐ ┌─────────────────────┐  intentos_fallidos
 │ id (siempre 1) │ │ id                  │  ┌──────────────┐
 │ tema           │ │ token_hash (huella) │  │ id           │
 │ idioma         │ │ dispositivo         │  │ ip           │
 │ zona_horaria   │ │ creada_en           │  │ momento      │
 │ actualizada_en │ │ ultimo_uso          │  └──────────────┘
 └────────────────┘ │ caduca_en           │
                    └─────────────────────┘
```

- **`tarea_padre_id`:** una subtarea apunta a otra fila de la misma tabla `tareas`. Vacío = tarea principal. Solo hay un nivel, y una tarea completada siempre tiene todas sus subtareas completadas. La `posicion` de una subtarea solo se compara con la de sus hermanas. Borrar una tarea borra también sus subtareas.
- **`borrada_en`:** borrar no elimina la fila, solo la marca. Esto permite **Deshacer** y la futura sincronización con Android.
- **Fecha y hora "de reloj":** se guardan tal cual las escribes (`2026-11-27` y `18:00`), sin convertir a UTC, para que una tarea del viernes nunca aparezca el jueves. La zona horaria de Ajustes se usa para saber qué día es "hoy" (y con eso, qué está vencido y qué es "Mañana").
- **Dónde se calcula "hoy":** las fechas relativas y el color de vencida se calculan en el frontend (`frontend/src/utilidades/fechas.ts`), porque son cosas de *cómo se ve*. La zona horaria sale de una sola función, `zonaHoraria()` (`utilidades/zona.ts`): desde la fase 12D, la de Ajustes (hasta entonces, la del navegador).
- **El reloj de la app** (`utilidades/reloj.ts`, fase 8D): `useAhora()` da el día y la hora de ahora ("2026-11-22", "09:05") y redibuja a quien lo usa cuando cambian. Un único temporizador para toda la app mira la hora cada 15 segundos (con `useSyncExternalStore`). Así, una tarea de hoy se pone en rojo en cuanto pasa su hora, y a medianoche "Mañana" pasa a ser "Hoy", sin recargar.
- **Vencida** (`estaVencida`): pendiente y con fecha anterior a hoy, o de hoy con una hora que ya ha pasado.
- **Solo hay hora si hay fecha:** el backend rechaza una hora sin fecha (422) y, al quitar la fecha, quita también la hora.

## 6. Desarrollo y producción

| | En mi ordenador (desarrollo) | En el VPS (producción) |
| --- | --- | --- |
| Base de datos | PostgreSQL en Docker | PostgreSQL en Docker, con volumen y copias de seguridad |
| Backend | Uvicorn que se reinicia solo al guardar cambios | Uvicorn en su contenedor |
| Frontend | Servidor de Vite con recarga instantánea; reenvía `/api` al backend | Archivos ya empaquetados que sirve Caddy |
| HTTPS | No hace falta (`localhost`) | Caddy con certificado de Let's Encrypt |
| Arranque | `docker compose up` | `docker compose -f compose.prod.yml up -d` |

En los dos casos el navegador ve **una sola dirección** (`/` para la app y `/api` para los datos). Así no hacen falta permisos especiales entre dominios (CORS) y la cookie funciona sin complicaciones.

### La IP real del navegador

El camino de una petición es navegador → Caddy → backend. El backend necesita la IP del navegador para el bloqueo por demasiados intentos, y solo ve a Caddy. Por eso Caddy se la apunta en la cabecera `X-Forwarded-For`, con la IP de quien se ha conectado a él. Si el navegador escribe esa cabecera para inventarse otra IP, Caddy la sustituye: no se puede saltar el bloqueo.

### Detrás de otro Caddy (`docker-compose.vps.yml`)

Para un VPS que ya tiene su propio Caddy, que da el HTTPS a todas las apps, en la red de Docker `proxy_net`. Usa las mismas imágenes; solo cambia cómo se conectan:

```
navegador ─HTTPS─► Caddy del VPS ─proxy_net─► privatetasks_web (:80) ─interna─► privatetasks_backend (:8000) ─► privatetasks_db
```

- **Sin puertos.** Ningún contenedor tiene `ports:`. El Caddy de la app escucha en HTTP (`DOMINIO=":80"`) y solo se llega a él por las redes de Docker.
- **Dos redes.** `privatetasks_interna` (subred fija `172.30.77.0/24`, cambiable con `SUBRED_INTERNA`) con los cuatro contenedores, y `proxy_net` (`external: true`) solo con `privatetasks_web`.
- **Nombres únicos.** `container_name` con el prefijo `privatetasks_`. El servicio web también se llama `privatetasks_web`: Docker anuncia en `proxy_net` el nombre del servicio, y `web` podría ser el de otra app. Por lo mismo, el Caddy de la app busca al backend como `privatetasks_backend` (`NOMBRE_BACKEND`).
- **La IP real, en tres pasos.** El Caddy del VPS pone la IP del navegador en `X-Forwarded-For` y sustituye la que el navegador se invente. El Caddy de la app se la cree solo si llega desde una red privada (`PROXIES_DE_CONFIANZA=private_ranges`, con `trusted_proxies_strict`). El backend se la cree solo si llega desde la red interna: lo hacen `IPS_PROXY_CONFIANZA` (el filtro de `main.py`) y `--forwarded-allow-ips` (Uvicorn, que por defecto se fiaría de `127.0.0.1`).
- **Arranque.** `db` está lista cuando `pg_isready -h 127.0.0.1` contesta por la red. La primera vez, PostgreSQL arranca una versión provisional que solo escucha por un *socket* local, y `pg_isready` a secas la daba ya por lista. `backend` espera a `db` y `web` espera a `backend` (`condition: service_healthy`). En un reinicio del VPS, Docker arranca todos a la vez sin mirar `depends_on`, y `restart: unless-stopped` reintenta el backend hasta que la base de datos está lista.
- **Los datos, en carpetas** (`./data/postgres` y `./data/copias`) en vez de volúmenes con nombre.
- **El dominio no hace falta en la app.** No hay CORS ni lista de orígenes (todo va por la misma dirección), y la cookie no lleva dominio. Basta con `COOKIE_SEGURA=true`, que va fijo en el archivo.

Las dos variables nuevas del Caddyfile tienen un valor por defecto que deja la instalación normal como estaba: se fía solo de `127.0.0.1` (nadie de fuera del contenedor) y el backend se llama `backend`.

### Pruebas en un navegador real (fase 15)

Un tercer arranque, solo para probar: `compose.e2e.yml`, con su propio nombre de proyecto (`privatetasks-e2e`), así que nunca se mezcla con los otros dos.

```
 e2e (Playwright + Chromium) ──http://web──▶ web (Caddy + app compilada) ──/api──▶ backend ──▶ db (en memoria)
```

| Pieza | Qué es |
| --- | --- |
| `db` | PostgreSQL en **tmpfs** (memoria): empieza vacía y desaparece al pararla. |
| `backend` | El backend de siempre, con el usuario `prueba` (contraseña `prueba-e2e`, solo aquí) y `COOKIE_SEGURA=false`. Con `healthcheck` en `/api/health`: lo demás espera a que conteste. |
| `web` | La **imagen de producción** (`frontend/Dockerfile.prod`) con `DOMINIO=:80`. Se prueba lo mismo que corre en el servidor, service worker incluido. |
| `e2e` | La imagen oficial de Playwright. Monta `e2e/`, hace `npm ci` y lanza las pruebas. |

- **Lanzar:** `docker compose -f compose.e2e.yml run --rm e2e` (un archivo: añade `npx playwright test pruebas/sesion.spec.ts`). **Recoger:** `docker compose -f compose.e2e.yml down -v`.
- **Proyectos** (`e2e/playwright.config.ts`): `preparar` inicia sesión por la API y guarda la cookie (`storageState`); después, `escritorio` (1280 × 800) y `movil` (Pixel 7) ejecutan todas las pruebas, una a una (`workers: 1`), en español y con la zona de Madrid.
- **Cada prueba empieza igual:** `vaciarCuenta` (`e2e/pruebas/ayudas.ts`) borra las listas con la API de la app. No hay direcciones "solo para pruebas" en el backend. Lo que la prueba no está probando se prepara también por la API (`crearLista`, `crearTarea`, `cambiarLista`); lo que se prueba, siempre por la pantalla.
- **Los recorridos** (`e2e/pruebas/`), uno por archivo:

  | Archivo | Qué recorre |
  | --- | --- |
  | `sesion.spec.ts` | Contraseña incorrecta, entrar, cerrar sesión, entrar con la sesión guardada |
  | `listas-y-tareas.spec.ts` | Crear listas y tareas (título vacío no crea), recargar; editar título, descripción y fecha; título borrado |
  | `completar-y-deshacer.spec.ts` | Completar (con subtareas), eliminar, mover (con subtarea) y borrar una lista, deshaciendo cada cosa; el aviso dura 5 s |
  | `ordenar.spec.ts` | Arrastrar tareas (teclado y ratón) y columnas; orden por fecha → manual, con Deshacer |
  | `calendario.spec.ts` | Mes, semana, abrir un día y crear una tarea desde él (con reloj fijo: 18 de noviembre de 2026) |
  | `movil.spec.ts` | Solo en el móvil: deslizar con el dedo, puntos, menú ☰, día a pantalla completa |
  | `fallos.spec.ts` | Spec, apartado 5: no se puede guardar (con Reintentar), deshacer lo que ya ha cambiado, sesión caducada, sin conexión (también al abrir la app sin red), servidor inaccesible sin copia |

- **Las capturas del README** (15D) usan el mismo mundo de pruebas, con otra configuración (`e2e/playwright.capturas.config.ts`) para que no se saquen en cada pasada: `docker compose -f compose.e2e.yml run --rm e2e npx playwright test --config playwright.capturas.config.ts`. `e2e/capturas/capturas.spec.ts` crea datos inventados en español y en inglés, fija el reloj (miércoles 18 de noviembre de 2026, 10:00) y guarda 8 imágenes en `docs/capturas/` (carpeta compartida en `/capturas`): tareas en claro y en oscuro, calendario con el día abierto y móvil.
- **Provocar fallos:** `page.route` contesta en lugar del servidor (un 500 al guardar, un 503 de la puerta); `context.setOffline` es el modo avión.
- **Chromium completo (`channel: "chromium"`).** La versión ligera que Playwright usa por defecto sin ventana no hace caso de `--unsafely-treat-insecure-origin-as-secure`: en `http://web` no había service worker. Con el Chromium completo sí, y la app se prueba como en el móvil. Cuesta tiempo: una pasada completa tarda unos 4–5 minutos.

- **Cómo se encuentran las cosas:** por su papel y su nombre accesible (`getByRole`, `getByLabel`), y cada columna por su región (`<section aria-label>`). La única excepción es el orden de las tareas, que se lee de la estructura (`titulosPendientes`).
- **Arrastrar:** con el teclado desde el asa ⠿ (mismo código de ordenar que el ratón y el dedo) y una prueba con el ratón. La pulsación larga del dedo no se simula: se prueba a mano.
- **El tiempo:** `page.clock` hace que la página crea que es otro momento. `setFixedTime` fija la fecha (calendario); `install` + `fastForward` adelanta los temporizadores (el aviso de 5 s) sin esperarlos.
- **Si algo falla:** captura, vídeo y traza en `e2e/resultados/`, e informe HTML en `e2e/informe/` (los dos fuera de git). Para ver las trazas: `docker compose -f compose.e2e.yml run --rm --no-deps -p 9323:9323 e2e npx playwright show-report informe --host 0.0.0.0` y abrir `http://localhost:9323`.

## 7. Cómo quedarán las carpetas

```
ProyectoPrivateTasks/
├── backend/
│   ├── app/
│   │   ├── main.py          ← arranca FastAPI
│   │   ├── rutas/           ← las direcciones /api/... (listas, tareas, sesión...)
│   │   ├── modelos/         ← las tablas (SQLAlchemy)
│   │   ├── esquemas/        ← la forma de los datos que entran y salen (Pydantic)
│   │   └── servicios/       ← las reglas del spec (subtareas, orden, deshacer...)
│   ├── migraciones/         ← historial de cambios de tablas (Alembic)
│   ├── tests/               ← pruebas con pytest
│   └── Dockerfile
├── frontend/
│   ├── public/              ← el icono de la app (icono.svg) y sus PNG; se copian tal cual
│   ├── pwa-assets.config.ts ← cómo crear los PNG del icono (fase 14C)
│   ├── src/
│   │   ├── pantallas/       ← Tareas, Calendario, Ajustes, Inicio de sesión
│   │   ├── componentes/     ← piezas reutilizables (Columna, Tarea, Aviso...)
│   │   ├── api/             ← funciones que llaman al backend
│   │   ├── utilidades/      ← funciones sueltas (ordenar tareas, navegación...)
│   │   ├── pruebas/         ← preparación común de las pruebas (Vitest)
│   │   └── traducciones/    ← es.json, en.json
│   ├── Dockerfile           ← desarrollo (servidor de Vite)
│   └── Dockerfile.prod      ← producción: compila React y lo mete en la imagen de Caddy
├── e2e/                     ← pruebas en un navegador real (Playwright, fase 15)
│   ├── playwright.config.ts ← dirección, escritorio y móvil, qué guardar si falla
│   ├── pruebas/             ← los recorridos (*.spec.ts), preparar.setup.ts y ayudas.ts
│   ├── playwright.capturas.config.ts ← solo para sacar las capturas del README
│   └── capturas/            ← los datos de ejemplo y las capturas (15D)
├── docs/capturas/           ← las capturas del README, en español y en inglés
├── copias-seguridad/        ← contenedor de copias: Dockerfile, copia.sh, restaurar.sh, horario
├── db/init/                 ← SQL de la primera vez (crea la base de datos de pruebas)
├── Caddyfile                ← configuración de la puerta HTTPS
├── compose.yml              ← arranque en desarrollo
├── compose.prod.yml         ← arranque en el VPS (abre los puertos 80 y 443)
├── docker-compose.vps.yml   ← arranque en un VPS con su propio Caddy (red proxy_net, sin puertos)
├── compose.e2e.yml          ← pruebas en un navegador real: un mundo de pruebas desechable
├── .dockerignore            ← qué entra en la imagen de Caddy (lista blanca)
├── .gitattributes           ← los scripts .sh siempre con saltos de línea de Linux
├── DESPLIEGUE.md            ← guía del servidor: instalar, actualizar, copias, mudanza
├── README.md, README.es.md  ← la portada en GitHub (inglés y español): qué es, capturas, instalar
├── LICENSE                  ← licencia MIT
├── .env.example             ← plantilla del .env (el .env real no se sube a GitHub)
└── spec.md, plan.md, todo.md, ARQUITECTURA.md, APRENDIZAJE.md
```

## 8. Decisiones confirmadas

Aprobadas el 21 de noviembre de 2026, al cerrar la Fase 0.

1. **TypeScript o JavaScript en el frontend.** Recomiendo TypeScript: al principio cuesta un poco más, pero avisa de muchos errores antes de ejecutar y el editor te ayuda mejor. JavaScript es más directo para empezar.
2. **Caddy como puerta HTTPS** (en lugar de Nginx). Caddy consigue el certificado solo y su configuración ocupa pocas líneas.
3. **Sesión con cookie guardada en la base de datos** (en lugar de tokens JWT). Encaja con "Dispositivos conectados" y con poder cerrar una sesión concreta.
4. **Las piezas de apoyo del apartado 3.** Son todas de código abierto, sin servicios externos ni seguimiento, como pide el spec.

Aprobadas el 22 de noviembre de 2026, con el plan de la Fase 3:

5. **Fechas con `Intl` en lugar de date-fns.** Para los textos del spec ("Hoy", "Viernes", "lun, 3 nov", "Hace 3 días") basta con `Intl.DateTimeFormat` y una resta de días. Es una librería menos.
6. **Zona horaria provisional = la del navegador**, hasta que los Ajustes (fase 12) tengan la suya.

Aprobadas el 22 de noviembre de 2026, con el plan de la Fase 4:

7. **El servidor, un Ubuntu con Docker**, con Caddy como única puerta (revisada el 20 de diciembre de 2026). Cambiar de servidor se hace con una copia de seguridad.
8. **Las copias, en un contenedor propio** en lugar del cron del servidor: una diaria a las 4:00, y se guardan 14 días. También hay copias manuales, que siguen la misma regla de los 14 días.

Aprobadas el 28 de noviembre de 2026, con el plan de la Fase 7:

9. **Deshacer «Cambiado a orden manual» recupera también el orden manual de antes.** El frontend envía las posiciones anteriores, como al deshacer Mover. Así se cumple «Deshacer devuelve todo exactamente a como estaba».
10. **Las subtareas, siempre en orden manual** dentro de su tarea, también en una lista por fecha. Arrastrar una subtarea no cambia el modo de la lista.

Aprobadas el 29 de noviembre de 2026, con el plan de la Fase 8:

11. **Una selección de unos 200 iconos de Lucide con palabras en español**, en lugar de los ~1.600 que solo se pueden buscar por su nombre en inglés.
12. **El panel izquierdo solo tiene lo que ya funciona.** Calendario, Favoritas y Ajustes aparecen en sus fases, sin botones que no hacen nada.
13. **El color de una lista se guarda por su nombre**, no por su tono (ver «Icono, color y listas ocultas»).

Aprobadas el 29 de noviembre de 2026, con el plan de la Fase 9:

14. **La pantalla en la que estás se guarda en la dirección** (`…/#favoritas`), con código propio y sin librería (en lugar de react-router). Al recargar o al caducar la sesión vuelves a la misma pantalla, y el botón Atrás funciona.
15. **En Favoritas, las completadas van en «Completadas (n)», plegada**, como en las columnas. El contador del panel cuenta solo las pendientes.
16. **Al pulsar una tarea de Favoritas, se despliega en ese mismo sitio**, sin ir a su columna.
17. **El buscador filtra la pantalla en la que estás** (9D): en Tareas, las columnas visibles; en Favoritas, las favoritas. Se filtra en el navegador, por título, sin mayúsculas ni tildes. Las listas ocultas no entran (no se ven), salvo sus favoritas en Favoritas.
18. **El texto de la búsqueda no se guarda en la dirección**: al recargar, el buscador sale vacío. Se borra con la X, con Escape o al cambiar de pantalla.
19. **Al buscar** (9D): una subtarea que coincide se ve con su tarea padre; una tarea que coincide, con todas sus subtareas. Una columna sin coincidencias se queda, con un aviso. «Completadas (n)» cuenta solo las que coinciden y sigue plegada. Las tareas no se arrastran, y la desplegada no desaparece mientras la editas.
20. **La fecha y la hora se eligen en una ventana propia** (`componentes/SelectorFecha.tsx`), en el centro de la pantalla y con el fondo borroso, en lugar de los selectores del navegador. Tiene atajos (Hoy, Mañana, Próxima semana), el calendario del mes (la semana empieza en lunes) y la hora (Sin hora, 9:00, 12:00, 18:00 u otra escrita a mano). Cada elección se guarda al momento y cierra la ventana. Las cuentas del calendario están en `utilidades/calendario.ts`, y servirán para la vista de mes de la fase 10. Todas las ventanas modales tienen el fondo borroso.

Aprobadas el 29 de noviembre de 2026, con el plan de la Fase 10:

21. **El calendario se alimenta de la caché del navegador**, sin dirección nueva en el backend: solo enseña tareas de listas visibles, que ya están ahí.
22. **Las subtareas con fecha también salen en el calendario**, como en «2 tareas para hoy».
23. **El buscador también filtra el calendario**, como las columnas y Favoritas (9D).
24. **En la dirección solo va `#calendario`**: ni Mes/Semana ni el mes que ves. Al recargar, el mes de hoy.
25. **La semana empieza en lunes**, como en el boceto y en la ventana «Fecha y hora».
26. **En la fase 10, pulsar un día no hace nada**: la vista de día llega en la fase 11, y hasta entonces la rejilla ocupa todo el ancho.

Aprobadas el 29 de noviembre de 2026, con el plan de la Fase 11:

27. **La vista de día es un panel a la derecha del calendario**, como en el boceto, en Mes y en Semana. Se abre al pulsar un día y se cierra con la X. No va en la dirección.
28. **Las tareas del panel son como las de Favoritas**: completar, estrella, ⋮ y desplegar.
29. **El panel enseña solo las pendientes** (como el calendario), y el buscador también lo filtra.
30. **Al crear desde un día, solo se eligen listas visibles**: por defecto la primera, y recuerda la última elegida.
31. **`POST /api/tasks` acepta `fecha`, sin hora**: la tarea nace con su fecha en un solo paso. La hora se pone después, al editarla.

Aprobadas el 29 de noviembre de 2026, con el plan de la Fase 12:

32. **Cerrar «todas» las sesiones = cerrar las demás**, menos la de este dispositivo. Para salir de este ya está «Cerrar sesión».
33. **Al empezar, el idioma y la zona del navegador.** En la base de datos empiezan vacíos («sin elegir»), y la primera vez que se abre la app el frontend guarda el idioma del navegador (español; si no, inglés) y su zona horaria.
34. **La zona horaria se elige con un desplegable** con todas las zonas y un botón «Usar la de este dispositivo».
35. **Antes de iniciar sesión**, como los ajustes necesitan sesión, la pantalla de inicio usa el tema y el idioma que este navegador recuerda de la última vez; si no hay, automático y el idioma del navegador.
36. **Ajustes es una pantalla más** (`#ajustes`), con su botón en el pie del panel.

Aprobada el 30 de noviembre de 2026:

37. **Sin importar ni exportar.** Se descarta la fase 13: la app no importa desde Google Takeout ni exporta a JSON. En el spec pasa a «Fuera del proyecto». Las fases siguientes conservan su número.

Aprobadas el 30 de noviembre de 2026, con el plan de la Fase 14:

38. **Una versión nueva avisa con «Hay una versión nueva · Actualizar»**: la app recarga cuando tú lo pulsas, no sola, para no cortar lo que estés escribiendo.
39. **En el móvil, las columnas no se arrastran**: deslizar el dedo de lado solo cambia de lista. Las tareas sí se arrastran, con una pulsación larga.
40. **El calendario y Ajustes, adaptados lo justo** para caber en el móvil sin desplazamiento lateral.
41. **«Móvil» = una pantalla de menos de 768 px de ancho**, sea cual sea el aparato.
42. **Servidor inaccesible con datos guardados = sin conexión**: el mismo modo solo lectura con su aviso, aunque el móvil tenga red (wifi sin internet, VPS caído).
43. **En el menú del móvil, pulsar una lista visible lleva a su columna.**

Aprobadas el 1 de diciembre de 2026, con el plan de la Fase 15:

44. **Las pruebas en un navegador real, con Playwright dentro de Docker** (su imagen oficial), contra la imagen de producción y en un mundo de pruebas aparte (`compose.e2e.yml`). En Windows no hace falta instalar nada más que Docker.
45. **README en inglés (`README.md`) y en español (`README.es.md`)**, enlazados entre sí.
46. **Licencia MIT.**

Aprobadas el 20 de diciembre de 2026, con los retoques de la Fase 15E:

47. **«Hoy» y «Mañana» de un toque**, en la tarea o subtarea desplegada, solo si no tiene fecha. Con fecha queda la pastilla, que abre la ventana «Fecha y hora».
48. **Pulsar fuera pliega la tarea desplegada** y guarda lo escrito, como «Plegar». Con una subtarea a medio escribir no se pliega.
49. **De la descripción se quitan las líneas vacías del principio y del final**, no las que separan párrafos.

Aprobadas el 22 de diciembre de 2026, para el VPS con su propio Caddy:

50. **Un archivo aparte, `docker-compose.vps.yml`**, que no cambia la instalación normal (`compose.prod.yml`). Usa las mismas imágenes; el Caddyfile cambia con dos variables.
51. **Cada pieza se fía solo de la anterior para saber la IP**: el Caddy de la app, de las redes privadas, y el backend, de la red interna (también Uvicorn).
52. **En el VPS, los datos en `./data`** y nombres de contenedor con el prefijo `privatetasks_`.

## 9. Cómo se prueba

Tres niveles, de lo pequeño a lo grande. Cada regla del spec está vigilada al menos por uno; las importantes, por varios.

| Nivel | Qué prueba | Cuántas | Cómo se lanza |
| --- | --- | --- | --- |
| **pytest** (`backend/tests/`) | Las reglas en el servidor: lo que se guarda, lo que se rechaza (401, 404, 409, 422, 429) | 271 | `docker compose exec backend pytest` |
| **Vitest** (`frontend/src/**/*.test.ts(x)`) | Piezas de la pantalla en un navegador de mentira (jsdom), con un servidor de mentira | 557 | `docker compose exec frontend npx vitest run` |
| **Playwright** (`e2e/pruebas/`) | Recorridos completos en un Chromium real, contra la imagen de producción | 55 (+6 saltadas a propósito) | `docker compose -f compose.e2e.yml run --rm e2e` (ver apartado 6) |

Repaso hecho en la fase 15C (1 de diciembre de 2026): cada fila de los apartados 2 y 5 del spec, con las pruebas que la vigilan. «P» = pytest, «V» = Vitest, «E» = Playwright (archivo de `e2e/pruebas/`).

### Reglas (spec, apartado 2)

| Situación | Pruebas |
| --- | --- |
| Borrar una lista con tareas, tras confirmar | P `test_listas` (borrar_una_lista_borra_sus_tareas) · V `PantallaTareas` (confirmación con el número, Cancelar) · E `completar-y-deshacer` |
| Ocultar una lista | P `test_aspecto_listas` (ocultar_y_mostrar), `test_favoritas` (incluye_las_de_una_lista_oculta) · V `PanelIzquierdo` (el ojo), `Calendario` (las de una lista oculta no salen), `Favoritas` · E `calendario` |
| Borrar una tarea con subtareas | P `test_subtareas` (borrar_la_tarea_padre_borra_sus_subtareas) · V `Columna` (desaparecen también sus subtareas) |
| Mover una tarea: sus subtareas van con ella | P `test_mover` (las_subtareas_se_mueven_con_su_tarea) · E `completar-y-deshacer` |
| Mover una subtarea: pasa a tarea normal | P `test_mover` (una_subtarea_movida_pasa_a_ser_tarea_normal) |
| Completar una tarea con subtareas | P `test_subtareas` · V `api/tareas`, `Columna` · E `completar-y-deshacer` |
| Desmarcar una tarea completada | P `test_subtareas` (desmarcar_la_tarea_padre…) · V `api/tareas` |
| Completar una subtarea sola («de: …») | P `test_subtareas` · V `Columna`, `utilidades/subtareas` |
| Completar después la tarea padre: se agrupan | P `test_subtareas` (conserva_su_momento) · V `utilidades/subtareas`, `Columna` |
| Desmarcar una subtarea de una tarea completada | P `test_subtareas` · V `api/tareas`, `Columna` |
| Completar todas las subtareas no completa la padre | P `test_subtareas` · V `api/tareas` |
| Deshacer devuelve todo a como estaba | P `test_deshacer` (completar, eliminar, mover, borrar lista), `test_orden` (paso a manual) · V `Columna`, `PantallaTareas`, `Orden` · E `completar-y-deshacer`, `ordenar` |
| Tarea vencida (también de hoy con la hora pasada) | V `utilidades/fechas` (estaVencida, con la hora justa), `Diseno` (se pone en rojo sola), `Columna` |
| Orden manual: la nueva, la primera | P `test_tareas`, `test_orden` · E `listas-y-tareas` |
| Orden por fecha (con hora antes que todo el día; sin fecha al final) | P `test_orden` (orden_por_fecha) · V `Orden`, `utilidades/subtareas` · E `ordenar` |
| Arrastrar en una lista por fecha → manual, con aviso y Deshacer | P `test_orden` · V `Orden` · E `ordenar` |
| Favoritas: la marcada más recientemente, primero | P `test_favoritas` · V `Favoritas` |
| Fechas relativas (Hoy, Mañana, Viernes, «lun, 3 nov», Hace 3 días…) | V `utilidades/fechas` (textoFecha, en español y en inglés) · E `listas-y-tareas` («Mañana») |
| Una tarea del viernes nunca sale el jueves (zona horaria) | V `utilidades/fechas` (el mismo instante, otro día según la zona), `utilidades/zona` |

### Qué pasa cuando algo falla (spec, apartado 5)

| Situación | Pruebas |
| --- | --- |
| Usuario o contraseña incorrectos | P `test_acceso` (sin_decir_cual) · V `App` · E `sesion` |
| Demasiados intentos | P `test_acceso` (cinco fallos, un minuto, otras IP) · V `App` · *no en E: bloquearía un minuto a las demás pruebas, que entran desde la misma IP* |
| Sesión caducada: al inicio y, al entrar, a donde estaba | P `test_acceso` (una_sesion_caducada_no_sirve), `test_sesiones` · V `App` · E `fallos` |
| No se puede guardar un cambio: se deshace y avisa con Reintentar | V `Columna`, `DetalleTarea`, `PanelIzquierdo`, `Orden`, `Ajustes`, `Dispositivos`, `VistaDia` · E `fallos` |
| Sin conexión: aviso y solo lectura | V `SinConexion`, `api/conexion`, `api/persistencia` · E `fallos` (también al abrir la app sin red) |
| Servidor inaccesible y nada guardado: pantalla completa con Reintentar | V `SinConexion` · E `fallos` |
| Deshacer cuando la tarea ya ha cambiado | P `test_deshacer` y `test_orden` (todas las `no_se_deshace_…`) · V `Columna`, `Orden`, `PantallaTareas` · E `fallos` |
| Título vacío al crear una tarea o una lista | P `test_tareas`, `test_listas` · V `Columna`, `PanelIzquierdo`, `Diseno`, `DetalleTarea`, `VistaDia` · E `listas-y-tareas` |
| Título borrado al editar: vuelve el anterior | P `test_tareas` (titulo_vacio_no_cambia_nada), `test_listas` · V `DetalleTarea`, `PantallaTareas` (nombre de la lista) · E `listas-y-tareas` |

**Lo que se prueba a mano:** arrastrar una tarea con el dedo (pulsación larga), instalar la app en Android y el uso diario.
