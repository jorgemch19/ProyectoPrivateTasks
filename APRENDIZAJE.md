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
