# Private Tasks — spec

## Resumen

Private Tasks es un gestor de tareas y calendario para sustituir a Google Tasks sin depender de Google. Es una app para mí, para usarla a diario, y además la publicaré en GitHub como código abierto para que otros puedan instalarla en su propio servidor.

- **Un solo usuario:** yo. Cada persona que la use instala su propia copia.
- **Dónde se usa:** en el navegador del ordenador y del móvil (Android). En el móvil se instala como app (web instalable, PWA).
- **Dónde vive:** en mi VPS con Ubuntu.
- **Privacidad:** los datos no salen de mi servidor. Sin servicios de Google ni de terceros obligatorios, sin seguimiento.

## Tecnología

| Parte | Elección |
| --- | --- |
| Backend | Python con FastAPI |
| Base de datos | PostgreSQL |
| Frontend | React, como web instalable (PWA) |
| Despliegue | Docker Compose en el VPS Ubuntu, con HTTPS |
| Notificaciones (más adelante) | ntfy |

## 1. Funciones de la versión 1

### Acceso

- Pantalla de inicio de sesión con usuario y contraseña. No hay registro: el usuario y la contraseña se definen en el archivo `.env` del servidor (la contraseña guardada como hash, nunca en claro).
- La sesión dura 30 días y se renueva con el uso.
- Cerrar sesión, y ver los dispositivos conectados para cerrar la sesión de uno o de todos.

### Listas

- Crear listas (por ejemplo, Universidad o Trabajo).
- Cambiar su nombre, su icono (de una colección grande de iconos, con buscador) y su color (de una paleta fija).
- Borrar una lista: se borran también sus tareas, previa confirmación que dice cuántas tiene.
- Ocultar o mostrar cada lista.
- Reordenar las listas arrastrándolas de izquierda a derecha.
- Elegir cómo se ordenan sus tareas: orden manual o por fecha.
- Contador con el número de tareas principales pendientes (sin contar subtareas, tengan fecha o no).

### Tareas

- Crear tareas dentro de una lista, con título, descripción y fecha (la hora es opcional).
- Botón para marcarla como hecha y estrella para marcarla como favorita.
- Menú de tres puntos con **Eliminar** y **Mover a otra lista**.
- Al pulsar una tarea se despliega dentro de su columna para editarla. Se guarda sola, sin botón de guardar.
- Reordenar tareas arrastrándolas.
- Las completadas van al final de su lista, en una sección plegable **Completadas (n)**, cerrada por defecto.
- Al completar, eliminar o mover sale un aviso con **Deshacer** durante 5 segundos.

### Subtareas

- Funcionan como una tarea, pero dentro de otra tarea. Solo un nivel: una subtarea no puede tener subtareas.

### Favoritas

- No es una lista: es una vista que se abre desde el panel izquierdo y reúne las tareas con estrella de todas las listas.
- Desde ella no se pueden crear tareas.

### Búsqueda

- Filtra por título las tareas de la pantalla en la que estás: en Tareas, las de las columnas visibles; en Favoritas, las favoritas. No distingue mayúsculas ni tildes.
- Una subtarea que coincide se ve con su tarea. Una columna sin coincidencias sigue en su sitio, con un aviso.

### Calendario

- Vistas de mes, semana y día. El día de hoy, resaltado.
- Muestra las tareas pendientes con fecha de las listas visibles. Las completadas no salen.
- Cada tarea es una etiqueta con el color y el icono de su lista.
- Si en un día no caben todas, se ven las que caben y el resto como iconos de colores con un indicador "+N".
- Al pulsar un día se abre su vista de día: solo las tareas de ese día, ordenadas por hora de menor a mayor; las que no tienen hora, siempre al final.
- Desde la vista de día se pueden crear tareas con esa fecha, eligiendo antes la lista.

### Ajustes

- **Importar** desde Google Takeout (archivo `Tasks.json`).
- **Exportar** todo a un archivo JSON.
- **Tema:** claro, oscuro o automático (según el sistema), automático por defecto.
- **Idioma:** español o inglés.
- **Zona horaria.**
- Los ajustes se guardan en el servidor, así que son iguales en todos los dispositivos.

### Móvil

- En el móvil se ve una lista cada vez y se cambia de lista deslizando hacia los lados. El panel izquierdo se convierte en un menú desplegable.
- Se instala como app desde Chrome en Android.
- Sin conexión muestra las tareas en solo lectura, con un aviso de "sin conexión".

## 2. Reglas

| Situación | Qué pasa |
| --- | --- |
| Borrar una lista con tareas | Se borran la lista y sus tareas, tras confirmar |
| Ocultar una lista | Deja de verse como columna y en el calendario. Sigue en el panel izquierdo, y sus favoritas siguen en Favoritas |
| Borrar una tarea con subtareas | Se borran también sus subtareas |
| Mover una tarea a otra lista | Sus subtareas se mueven con ella |
| Mover una subtarea a otra lista | Pasa a ser una tarea normal en esa lista |
| Completar una tarea con subtareas | Se completan la tarea y todas sus subtareas |
| Desmarcar una tarea completada | Vuelven a pendientes la tarea y todas sus subtareas |
| Completar una subtarea sola | Va a Completadas indicando a qué tarea pertenece ("de: Preparar examen") |
| Completar después la tarea padre | Sus subtareas ya completadas se agrupan dentro de ella |
| Desmarcar una subtarea de una tarea completada | Vuelven a pendientes la subtarea y la tarea padre; las demás subtareas siguen completadas |
| Completar todas las subtareas | La tarea padre no se completa sola |
| Deshacer | Devuelve todo exactamente a como estaba antes de esa acción |
| Tarea vencida | Pendiente y con fecha anterior a hoy, o de hoy con una hora que ya ha pasado (una tarea de hoy a las 10:00 está vencida desde las 10:01; una de hoy sin hora, no) |

**Orden**

- **Manual:** el que el usuario deja arrastrando. Una tarea nueva aparece la primera.
- **Por fecha:** primero las tareas con fecha, por día y hora; dentro de un mismo día, las de todo el día después de las que tienen hora. Las tareas sin fecha, al final.
- Si se arrastra una tarea en una lista ordenada por fecha, la lista pasa a orden manual partiendo del orden que se estaba viendo, y solo se mueve la tarea arrastrada. Sale un aviso "Cambiado a orden manual" con Deshacer.
- **Favoritas:** por el momento en que se marcaron, de la más reciente a la más antigua.

**Fechas relativas** (con la zona horaria de Ajustes)

| Fecha | Se muestra |
| --- | --- |
| Hoy | Hoy (con hora si la tiene: "Hoy, 18:00") |
| Mañana | Mañana |
| En los próximos 6 días | Nombre del día: "Viernes" |
| Más adelante | "lun, 3 nov" (con el año si es de otro año) |
| Ayer | Hace un día |
| Antes | Hace 3 días, Hace 5 días... |

## 3. Pantallas

| Pantalla | Qué tiene |
| --- | --- |
| Inicio de sesión | Usuario, contraseña y mensajes de error |
| Tareas (principal) | Panel izquierdo y las listas visibles como columnas de ancho fijo, una al lado de otra, con desplazamiento horizontal si no caben |
| Favoritas | Las tareas con estrella de todas las listas |
| Calendario | Vistas de mes, semana y día |
| Ajustes | Importar, exportar, tema, idioma, zona horaria y dispositivos conectados |

**Panel izquierdo:** selector Tareas / Calendario, acceso a Favoritas, todas las listas (icono, color, contador y botón de mostrar u ocultar), botón **Nueva lista** y acceso a Ajustes.

**Cada columna:** cabecera con icono, nombre y menú de la lista; botón **Añadir tarea** fijo arriba; las tareas; y la sección Completadas al final.

**Primera vez:** sin listas, un mensaje invita a crear la primera lista o a importar desde Google.

**Diseño**

- Limpio y profesional como Google Tasks, pero con personalidad: verde como color principal, letra normal, iconos y colores por lista, una animación breve al completar e ilustraciones en los estados vacíos.
- Fecha de cada tarea, con el icono del calendario: la de hoy en verde, la vencida en rojo y las demás en gris. En la tarea desplegada, la fecha y la hora son pastillas («Hoy», «10:00»).
- Tarea vencida: fondo rojo semitransparente. Favorita: fondo amarillo semitransparente y estrella. Vencida y favorita: fondo rojo con la estrella visible.
- Las subtareas de una tarea favorita también llevan el fondo amarillo, sean favoritas o no (solo cambia el color: no pasan a ser favoritas). Si una de ellas está vencida, manda el rojo.
- Sin atajos de teclado.

## 4. Datos que se guardan

Todo en PostgreSQL, en mi servidor.

| Dato | Campos |
| --- | --- |
| Listas | Nombre, icono, color, posición, visible u oculta, modo de orden |
| Tareas | Lista, tarea padre (si es subtarea), título, descripción, fecha, hora, favorita (y cuándo se marcó), completada (y cuándo), posición |
| Ajustes | Tema, idioma, zona horaria |
| Sesiones | Dispositivo, cuándo se usó por última vez, cuándo caduca |

- El usuario y la contraseña no están en la base de datos: van en el `.env`.
- Cada elemento tiene un identificador único (UUID) y la fecha de su última modificación.
- Lo borrado no se elimina al momento, se marca como borrado, para poder deshacer y para la sincronización futura con una app Android.
- Las fechas de las tareas se guardan tal como se escriben (día y hora "de reloj") y se interpretan con la zona horaria de Ajustes, para que una tarea del viernes nunca aparezca el jueves.

### Importar desde Google Takeout

Takeout entrega un `Tasks.json` con todas las listas y sus tareas. Las subtareas van justo después de su tarea padre, enlazadas con el campo `parent`. Los campos vacíos no aparecen, así que todos son opcionales.

| Campo de Takeout | Se convierte en | Nota |
| --- | --- | --- |
| Lista: `title` | Nombre | |
| Lista: `visibility_on_web_fullscreen` | Visible u oculta | `VISIBLE` = visible |
| Lista: `id`, tarea: `id` | Referencia de origen | Para no duplicar al importar dos veces |
| Tarea: `title`, `notes` | Título, descripción | |
| Tarea: `scheduled_time` (la entrada con `current: true`) | Fecha y, si la tiene, hora | Formato actual, en UTC |
| Tarea: `due` | Fecha | Exportaciones antiguas; solo si no hay `scheduled_time` |
| Tarea: `status`, `completed` | Completada y cuándo | |
| Tarea: `parent` | Tarea padre | |
| Tarea: `starred`, `star_time` | Favorita y cuándo | |
| Tarea: `deleted`, `hidden` | No se importan | |

- **Fechas:** el instante de `scheduled_time` se pasa a la zona horaria de Ajustes. Si da exactamente las 00:00, es una tarea de todo el día; si no, lleva esa hora. Ejemplo: `2026-11-03T23:00:00Z` en `Europe/Madrid` es el 4 de noviembre, todo el día. Por eso la pantalla de importar recuerda configurar antes la zona horaria.
- **Orden:** el orden en que vienen las tareas en el archivo.
- **Listas importadas:** icono por defecto y colores de la paleta, uno distinto por lista.
- **Resultado:** un resumen de lo creado y lo omitido.

### Exportar

- Todas las listas y tareas, incluidas las completadas, en JSON. Lo borrado no se exporta.
- Con la misma estructura que Takeout más los datos propios (hora, icono, color, visibilidad, orden), para que el mismo importador lea los dos formatos sin perder nada.

## 5. Qué pasa cuando algo falla (propuesta)

| Situación | Qué pasa |
| --- | --- |
| Usuario o contraseña incorrectos | "Usuario o contraseña incorrectos", sin decir cuál de los dos |
| Demasiados intentos de inicio de sesión | Bloqueo de un minuto: "Demasiados intentos. Prueba de nuevo en un minuto" |
| Sesión caducada | Vuelve a la pantalla de inicio de sesión y, al entrar, al punto donde estaba |
| No se puede guardar un cambio | El cambio se deshace en pantalla y sale un aviso con **Reintentar** |
| Sin conexión | Aviso de "sin conexión"; tareas en solo lectura y edición desactivada |
| Servidor inaccesible y nada guardado en el móvil | Mensaje a pantalla completa con **Reintentar** |
| Deshacer cuando la tarea ya ha cambiado | No se deshace nada y un aviso lo explica |
| Título vacío al crear una tarea o lista | No se crea |
| Título borrado al editar | Se recupera el título anterior |
| Archivo de importación no válido | "Este archivo no es una exportación válida"; no se importa nada |
| Error a mitad de una importación | No se importa nada: o se importa todo o nada |

## 6. Cómo comprobaremos que funciona

- **Pruebas automáticas** de todas las reglas del apartado 2 y de cada caso del apartado 5.
- **Pruebas a mano** al terminar cada fase del plan, siguiendo unos pasos concretos.
- **Pruebas de los recorridos principales** en un navegador real: iniciar sesión, crear lista y tareas, completar y deshacer, reordenar, calendario e importar desde Google.
- **Con mis datos reales:** importar mi exportación de Google Tasks y comparar el resultado con Google Tasks.
- **Uso diario:** la versión 1 está terminada cuando la uso cada día en el ordenador y en el móvil.

## 7. Versión 1 y más adelante

**Imprescindible para la versión 1:** todo lo de los apartados 1 a 6.

**Más adelante**

- Recordatorios: notificación al móvil a la fecha y hora que elija, mediante ntfy.
- App nativa para Android con sincronización sin conexión.
- Tareas repetitivas.
- Arrastrar tareas en el calendario para cambiarles la fecha.
- Convertir una tarea en subtarea arrastrándola.
- Feed de calendario (iCal).

**Fuera del proyecto**

- Varios usuarios o listas compartidas.
- Iniciar sesión con Google u otros servicios.
- Conectarse a la API de Google (solo importación por archivo).
- App para iOS.
- Adjuntar archivos.
- Atajos de teclado.
