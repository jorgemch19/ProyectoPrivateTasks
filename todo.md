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

- [ ] Comando para generar el hash de la contraseña
- [ ] Pantalla de inicio de sesión y sesión de 30 días
- [ ] Cerrar sesión
- [ ] Usuario o contraseña incorrectos
- [ ] Bloqueo por demasiados intentos
- [ ] Sesión caducada: volver al inicio de sesión y después al punto donde estaba
- [ ] Pruebas automáticas
- [ ] Probarlo y hacer commit

## Fase 3 — Detalles de la tarea

- [ ] Desplegar la tarea en su columna con guardado automático
- [ ] Editar título (si se borra, recuperar el anterior) y descripción
- [ ] Fecha con hora opcional
- [ ] Fechas relativas
- [ ] Favorita con estrella
- [ ] Colores de vencida y favorita
- [ ] Sección Completadas (n) plegable
- [ ] Contador de pendientes de cada lista
- [ ] Pruebas automáticas
- [ ] Probarlo y hacer commit

## Fase 4 — Primer despliegue en el VPS

- [ ] Empaquetar la app con Docker
- [ ] Configuración para el servidor con HTTPS
- [ ] Guía de instalación en Ubuntu
- [ ] Guía de actualización
- [ ] Guía de copias de seguridad y recuperación
- [ ] Instalarla en el VPS
- [ ] Probarlo desde el ordenador y el móvil y hacer commit

## Fase 5 — Subtareas

- [ ] Añadir subtareas (un solo nivel)
- [ ] Completar la tarea padre completa sus subtareas
- [ ] Subtarea completada sola con "de: tarea padre"
- [ ] Agrupar las subtareas completadas al completar la tarea padre
- [ ] Reglas de desmarcar
- [ ] Completar todas las subtareas no completa la tarea padre
- [ ] Pruebas automáticas
- [ ] Probarlo, hacer commit y actualizar el VPS

## Fase 6 — Deshacer, mover y borrar listas

- [ ] Deshacer durante 5 segundos al completar, eliminar o mover
- [ ] Menú de tres puntos: Eliminar y Mover a otra lista
- [ ] Reglas de mover tareas y subtareas
- [ ] Renombrar listas
- [ ] Borrar listas con confirmación y deshacer
- [ ] Aviso si no se puede deshacer
- [ ] Pruebas automáticas
- [ ] Probarlo, hacer commit y actualizar el VPS

## Fase 7 — Ordenar arrastrando

- [ ] Guardar el orden de tareas y listas
- [ ] Arrastrar tareas y subtareas
- [ ] Arrastrar columnas de listas
- [ ] Orden manual o por fecha en cada lista
- [ ] Paso automático a orden manual con aviso
- [ ] Pruebas automáticas
- [ ] Probarlo, hacer commit y actualizar el VPS

## Fase 8 — Iconos, colores y panel izquierdo

- [ ] Selector de icono con buscador
- [ ] Paleta de colores
- [ ] Panel izquierdo completo
- [ ] Mostrar y ocultar listas
- [ ] Mensaje de primera vez
- [ ] Diseño final: verde, animación al completar, estados vacíos
- [ ] Probarlo, hacer commit y actualizar el VPS

## Fase 9 — Favoritas y búsqueda

- [ ] Vista de Favoritas
- [ ] Búsqueda por título
- [ ] Pruebas automáticas
- [ ] Probarlo, hacer commit y actualizar el VPS

## Fase 10 — Calendario: mes y semana

- [ ] Consulta de tareas por rango de fechas
- [ ] Vista de mes
- [ ] Vista de semana
- [ ] Etiquetas con color e icono, y "+N" en días llenos
- [ ] Pruebas automáticas
- [ ] Probarlo, hacer commit y actualizar el VPS

## Fase 11 — Calendario: vista de día

- [ ] Vista de día ordenada por hora
- [ ] Crear tareas desde un día eligiendo la lista
- [ ] Pruebas automáticas
- [ ] Probarlo, hacer commit y actualizar el VPS

## Fase 12 — Ajustes

- [ ] Guardar los ajustes en el servidor
- [ ] Tema claro, oscuro o automático
- [ ] Idioma español o inglés (traducción al inglés)
- [ ] Zona horaria
- [ ] Dispositivos conectados
- [ ] Pruebas automáticas
- [ ] Probarlo, hacer commit y actualizar el VPS

## Fase 13 — Importar y exportar

- [ ] Archivos de ejemplo de Google Takeout para las pruebas
- [ ] Importar desde Google Takeout con todas las reglas del spec
- [ ] Importar todo o nada, con resumen
- [ ] Exportar a JSON
- [ ] Importar una exportación propia sin perder nada
- [ ] Pruebas automáticas
- [ ] Probarlo con mi exportación real, hacer commit y actualizar el VPS

## Fase 14 — Móvil e instalable

- [ ] Una lista cada vez y deslizar entre listas
- [ ] Panel izquierdo como menú en el móvil
- [ ] Instalable en Android
- [ ] Solo lectura sin conexión
- [ ] Mensaje de servidor inaccesible
- [ ] Probarlo en el móvil, hacer commit y actualizar el VPS

## Fase 15 — Cierre de la versión 1

- [ ] Pruebas de los recorridos principales en un navegador real
- [ ] Repaso de los casos de "Qué pasa cuando algo falla"
- [ ] README para GitHub con capturas y guía de instalación
- [ ] Una semana de uso diario
- [ ] Probarlo con alguien que no conoce el proyecto
