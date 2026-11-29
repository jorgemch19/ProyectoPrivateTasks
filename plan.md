# Private Tasks — plan

La versión 1 se construye en fases pequeñas. Cada fase termina en algo que puedo probar, se apoya en la anterior y no deja piezas sueltas. La fase 1 es la versión mínima que ya funciona; desde la fase 4, la app vive en mi VPS y la uso a diario.

Lo que tiene que hacer la app está en `spec.md`. Las tareas de cada fase, con sus casillas, están en `todo.md`.

**Reglas de todas las fases**

- Una fase está terminada cuando sus pasos de "Cómo lo pruebo" funcionan y entiendo lo que se ha hecho.
- Cada regla del spec que se construye lleva sus pruebas automáticas.
- Los casos de "Qué pasa cuando algo falla" (apartado 5 del spec) se hacen en la fase de la función a la que pertenecen, no al final.
- Desde la fase 4, al terminar cada fase se actualiza la app en el VPS.
- Las ideas nuevas que surjan se apuntan en el spec como "más adelante" y no cambian la fase en curso.

---

## Fase 1 — Versión mínima: listas y tareas

**Objetivo:** la app más sencilla que ya sirve, funcionando en mi ordenador.

- Proyecto preparado: backend, frontend y base de datos arrancan con un solo comando.
- Crear listas (solo con nombre) y verlas como columnas.
- Añadir tareas con título, marcarlas como hechas y eliminarlas.
- Las completadas van al final de su lista.
- Los datos se guardan en la base de datos.
- Título vacío: no se crea nada. Si no se puede guardar un cambio, sale un aviso.
- Los textos de la pantalla quedan preparados para traducir, aunque de momento solo estén en español.

**Cómo lo pruebo:** arranco la app, creo las listas "Trabajo" y "Casa", añado tres tareas, completo una, elimino otra y recargo la página: todo sigue como lo dejé. Intento crear una tarea sin título y no pasa nada.

## Fase 2 — Inicio de sesión

**Objetivo:** que solo yo pueda entrar, antes de poner la app en internet.

- Comando para generar el hash de mi contraseña y ponerlo en el `.env`.
- Pantalla de inicio de sesión; sesión de 30 días que se renueva con el uso; cerrar sesión.
- Usuario o contraseña incorrectos, demasiados intentos y sesión caducada, como dice el spec.

**Cómo lo pruebo:** entro con mi usuario; me equivoco de contraseña a propósito y veo el mensaje; fallo varias veces seguidas y me bloquea un minuto; cierro sesión y no puedo ver las tareas sin volver a entrar.

## Fase 3 — Detalles de la tarea

**Objetivo:** que las tareas tengan todo lo que necesito para usarlas de verdad.

- Al pulsar una tarea se despliega en su columna para editar título y descripción; se guarda sola. Si borro el título, se recupera el anterior.
- Fecha con hora opcional y fechas relativas: Hoy, Mañana, Viernes, Hace 3 días...
- Favorita con estrella.
- Colores: vencida en rojo, favorita en amarillo, las dos a la vez en rojo con estrella.
- Sección Completadas (n) plegable y contador de pendientes de cada lista.

**Cómo lo pruebo:** pongo fechas de ayer, hoy, mañana y la semana que viene, con y sin hora, y compruebo los textos y los colores. Marco una favorita y hago otra vencida y favorita a la vez. Pliego y despliego las completadas.

## Fase 4 — Primer despliegue en el VPS

**Objetivo:** usar la app desde cualquier sitio, en el ordenador y en el móvil.

- La app empaquetada con Docker y lista para arrancar en el servidor.
- HTTPS con un dominio.
- Guía paso a paso para instalarla en Ubuntu, actualizarla y hacer y recuperar copias de seguridad.

**Cómo lo pruebo:** sigo la guía en el VPS, abro la app con HTTPS desde el ordenador y desde el móvil, hago una copia de seguridad, borro una tarea de prueba, recupero la copia y la tarea vuelve.

## Fase 5 — Subtareas

**Objetivo:** tareas dentro de tareas, con todas sus reglas.

- Añadir subtareas desde la tarea desplegada (un solo nivel).
- Las reglas de subtareas del spec: completar la tarea padre completa sus subtareas, una subtarea completada sola indica su tarea padre ("de: ..."), desmarcar, etc.

**Cómo lo pruebo:** recorro las filas de subtareas de la tabla de reglas del spec una a una y compruebo cada resultado.

## Fase 6 — Deshacer, mover y borrar listas

**Objetivo:** poder equivocarme sin miedo.

- Aviso con **Deshacer** durante 5 segundos al completar, eliminar o mover.
- Menú de tres puntos de cada tarea: Eliminar y Mover a otra lista (las subtareas van con su tarea; una subtarea movida pasa a ser tarea normal).
- Renombrar y borrar listas, con confirmación y con deshacer.
- Si al deshacer la tarea ya ha cambiado, no se deshace nada y un aviso lo explica.

**Cómo lo pruebo:** completo una tarea con subtareas y deshago; borro una lista con tareas y deshago; muevo una tarea a otra lista y deshago; espero más de 5 segundos y el aviso desaparece.

## Fase 7 — Ordenar arrastrando

**Objetivo:** poner las tareas y las listas en el orden que quiero.

- Arrastrar tareas dentro de su lista, y subtareas dentro de su tarea.
- Arrastrar las columnas de las listas a izquierda y derecha.
- Elegir en cada lista orden manual o por fecha; al arrastrar en una lista por fecha, pasa a manual con su aviso.

**Cómo lo pruebo:** reordeno tareas y listas, recargo y el orden se mantiene; pongo una lista por fecha, compruebo el orden y arrastro una tarea para ver el aviso y el resultado.

## Fase 8 — Iconos, colores y panel izquierdo

**Objetivo:** que la app se vea como en los bocetos.

- Icono (con buscador) y color para cada lista.
- Panel izquierdo completo: listas con icono, color, contador y botón para mostrar u ocultar.
- Las listas ocultas desaparecen como columna y siguen en el panel.
- Mensaje de primera vez, sin listas.
- Diseño final: verde, animación al completar, ilustraciones en los estados vacíos.

**Cómo lo pruebo:** comparo la pantalla con el boceto de Tareas; oculto y muestro una lista; empiezo con la base de datos vacía y veo el mensaje de primera vez.

## Fase 9 — Favoritas y búsqueda

**Objetivo:** encontrar lo importante rápido.

- Vista de Favoritas desde el panel izquierdo, ordenada por cuándo se marcaron.
- Buscador que filtra por título las tareas de la pantalla en la que estás (columnas visibles o Favoritas).

**Cómo lo pruebo:** marco favoritas en varias listas (una oculta) y las veo todas en Favoritas; busco una palabra y en cada columna solo quedan las tareas que la contienen.

## Fase 10 — Calendario: mes y semana

**Objetivo:** ver mis tareas con fecha en el calendario.

- Vistas de mes y semana, con hoy resaltado.
- Etiquetas con el color y el icono de la lista; días llenos con "+N".
- Solo tareas pendientes de listas visibles.

**Cómo lo pruebo:** comparo con el boceto del calendario; completo una tarea y desaparece del calendario; oculto una lista y sus tareas también.

## Fase 11 — Calendario: vista de día

**Objetivo:** ver y planificar un día concreto.

- Al pulsar un día se abre su vista de día: tareas por hora, las que no tienen hora al final.
- Crear tareas desde la vista de día, eligiendo la lista.

**Cómo lo pruebo:** abro un día con tareas con y sin hora y compruebo el orden; creo una tarea desde ese día y la encuentro en su lista con la fecha correcta.

## Fase 12 — Ajustes

**Objetivo:** adaptar la app a mi gusto.

- Tema claro, oscuro o automático.
- Idioma español o inglés.
- Zona horaria.
- Dispositivos conectados: ver y cerrar la sesión de uno o de todos.

**Cómo lo pruebo:** cambio tema e idioma y reviso todas las pantallas; entro desde el móvil y cierro esa sesión desde el ordenador.

## Fase 13 — Importar y exportar

**Objetivo:** traer mis tareas de Google y poder sacarlas cuando quiera.

- Importar el `Tasks.json` de Google Takeout con todas las reglas del spec, con resumen al final.
- Archivo no válido o error a mitad: no se importa nada.
- Exportar todo a JSON e importarlo de vuelta sin perder nada.

**Cómo lo pruebo:** importo mi exportación real de Google Tasks y la comparo con Google Tasks; la importo otra vez y no se duplica nada; exporto, importo en una instalación vacía y comparo.

## Fase 14 — Móvil e instalable

**Objetivo:** usarla en el móvil como una app más.

- En el móvil, una lista cada vez, deslizando entre listas, y el panel izquierdo como menú.
- Instalable desde Chrome en Android.
- Sin conexión: tareas en solo lectura con aviso; servidor inaccesible: mensaje con Reintentar.

**Cómo lo pruebo:** la instalo en el móvil, cambio de lista deslizando, activo el modo avión y veo mis tareas con el aviso.

## Fase 15 — Cierre de la versión 1

**Objetivo:** dejarla terminada y lista para publicar.

- Pruebas de los recorridos principales en un navegador real.
- Repaso de los casos de "Qué pasa cuando algo falla".
- README del proyecto para GitHub, con capturas y la guía de instalación.

**Cómo lo pruebo:** la uso una semana a diario en el ordenador y en el móvil, y alguien que no conoce el proyecto la instala siguiendo solo el README.
