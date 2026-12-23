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
- Al pulsar fuera de la tarea desplegada, se pliega (y se guarda lo escrito). Si hay una subtarea a medio escribir, no se pliega, para no perderla.
- En una tarea o subtarea desplegada sin fecha, los botones **Hoy** y **Mañana** la ponen de un toque.
- De la descripción se quitan las líneas vacías del principio y del final. Las que separan párrafos se respetan.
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
| Ajustes | Tema, idioma, zona horaria y dispositivos conectados |

**Panel izquierdo:** selector Tareas / Calendario, acceso a Favoritas, todas las listas (icono, color, contador y botón de mostrar u ocultar), botón **Nueva lista** y acceso a Ajustes.

**Cada columna:** cabecera con icono, nombre y menú de la lista; botón **Añadir tarea** fijo arriba; las tareas; y la sección Completadas al final.

**Primera vez:** sin listas, un mensaje invita a crear la primera lista.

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

## 6. Cómo comprobaremos que funciona

- **Pruebas automáticas** de todas las reglas del apartado 2 y de cada caso del apartado 5.
- **Pruebas a mano** al terminar cada fase del plan, siguiendo unos pasos concretos.
- **Pruebas de los recorridos principales** en un navegador real: iniciar sesión, crear lista y tareas, completar y deshacer, reordenar y calendario.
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
- Favoritas al día con los cambios de otro dispositivo: si en otro dispositivo se crea una lista con una favorita, el contador del panel ya la cuenta, pero la vista Favoritas no la enseña hasta que la app vuelve a pedir las listas (al volver a la pestaña o al recargar). Visto al probar la fase 15C.

**Fuera del proyecto**

- Varios usuarios o listas compartidas.
- Iniciar sesión con Google u otros servicios.
- Conectarse a la API de Google.
- Importar y exportar: ni desde Google Takeout ni a un archivo JSON (descartado el 30 de noviembre de 2026; era la fase 13 del plan).
- App para iOS.
- Adjuntar archivos.
- Atajos de teclado.
