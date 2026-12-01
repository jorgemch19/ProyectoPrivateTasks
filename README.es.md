# Private Tasks

**Un gestor de tareas y calendario que instalas en tu propio servidor. Tus tareas viven en tu servidor: sin Google, sin servicios de terceros, sin seguimiento.**

[Read in English](README.md)

![Private Tasks en el ordenador: las listas como columnas, con fechas, favoritas y tareas vencidas](docs/capturas/tareas-es.png)

Private Tasks sustituye a Google Tasks para una persona. Instalas tu propia copia en un servidor pequeño y la usas desde el navegador del ordenador y, en el móvil Android, como una app instalada.

## Qué hace

- **Listas** una al lado de otra, como columnas, cada una con su icono y su color. Oculta las que no necesites ahora.
- **Tareas** con descripción, fecha y hora opcional, y **subtareas** (un nivel).
- **Estrella** en las importantes, y todas juntas en **Favoritas**.
- **Arrastra** tareas y listas para ponerlas en tu orden, u ordena una lista **por fecha**.
- **Deshacer** durante 5 segundos al completar, eliminar o mover.
- **Calendario** con vistas de mes, semana y día. Crea tareas desde un día.
- **Buscador** que filtra lo que estás viendo mientras escribes.
- **Ajustes:** tema claro, oscuro o automático; español o inglés; tu zona horaria; y los dispositivos con la sesión iniciada, para cerrar la de cualquiera.
- **En el móvil:** una lista cada vez (deslizando entre ellas), instalable desde Chrome y **sin conexión** en modo solo lectura.

| Calendario | Tema oscuro | Móvil |
| --- | --- | --- |
| ![Vista de mes con las tareas de hoy abiertas a la derecha](docs/capturas/calendario-es.png) | ![La pantalla de tareas con el tema oscuro](docs/capturas/tareas-oscuro-es.png) | ![Una lista cada vez en el móvil](docs/capturas/movil-es.png) |

## Privacidad

- Tus datos no salen de tu servidor. La letra también se sirve desde tu servidor: ni siquiera Google Fonts te ve.
- No hay registro y solo hay un usuario: tú. Tu usuario y el *hash* de tu contraseña están en el archivo `.env` del servidor, nunca la contraseña en claro.
- Sin analíticas, sin seguimiento, sin servicios externos.

## Estado

La versión 1 está casi terminada. Se usa a diario en un servidor con EasyPanel. Los pasos para instalarla en un Ubuntu limpio que hay más abajo **todavía no se han probado de principio a fin en un servidor real**. Si algo no funciona, abre una *issue*.

## Probarla en tu ordenador

Necesitas [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows o macOS) o Docker Engine (Linux), y Git.

```
git clone https://github.com/jorgemch19/ProyectoPrivateTasks.git
cd ProyectoPrivateTasks
cp .env.example .env
```

Crea el *hash* de la contraseña con la que vas a entrar. Te la pide dos veces (no se ve al escribir):

```
docker compose run --rm --no-deps backend python -m app.comandos.crear_hash
```

Abre `.env` con un editor de texto y cambia:

- `APP_USUARIO`: el usuario que quieras.
- `APP_HASH_CONTRASENA`: pega la línea entera que te ha dado el comando, **con sus comillas simples**.
- `POSTGRES_PASSWORD`: una contraseña cualquiera, de letras y números.

Arráncala (la primera vez tarda unos minutos):

```
docker compose up
```

Abre http://localhost:5173 y entra. Este es el arranque de desarrollo: se recarga al cambiar el código. Para pararla, Ctrl+C.

## Instalarla en un servidor (Ubuntu con tu dominio)

Para un Ubuntu 24.04 o 22.04 recién instalado. Caddy, que viene con la app, consigue y renueva solo el certificado HTTPS (Let's Encrypt). Para un servidor con **EasyPanel**, para mudarte de servidor y para más detalle, mira la guía completa: [DESPLIEGUE.md](DESPLIEGUE.md).

**1. Apunta tu dominio al servidor.** En el panel DNS de tu dominio, añade un **registro A**: nombre `tareas` (o el subdominio que quieras), valor la IP del servidor. Compruébalo desde tu ordenador con `nslookup tareas.tudominio.com`.

**2. Entra en el servidor y actualízalo.** Cambia `usuario` por el tuyo (mejor no usar `root` a diario; ver [DESPLIEGUE.md](DESPLIEGUE.md), apartado 2B):

```
ssh usuario@IP-DEL-SERVIDOR
sudo apt update && sudo apt upgrade -y
```

**3. Cortafuegos:** deja pasar solo SSH, HTTP y HTTPS. `ufw enable` avisa de que puede cortar la conexión SSH; no la corta, porque SSH está permitido. Responde `y`.

```
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443
sudo ufw enable
```

Si tu proveedor tiene además un cortafuegos en su panel web, abre ahí también los puertos 22, 80 y 443.

**4. Docker**, desde el repositorio oficial de Docker (pasos actuales: https://docs.docker.com/engine/install/ubuntu/):

```
sudo apt install -y ca-certificates curl git
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker $USER
exit
```

Vuelve a entrar (`ssh usuario@IP-DEL-SERVIDOR`) y comprueba que `docker compose version` da un número de versión.

**5. Descarga la app:**

```
git clone https://github.com/jorgemch19/ProyectoPrivateTasks.git
cd ProyectoPrivateTasks
cp .env.example .env
```

**6. Contraseñas.** El *hash* de tu contraseña de la app (te la pide dos veces; no se ve al escribir):

```
docker compose run --rm --no-deps backend python -m app.comandos.crear_hash
```

Y una contraseña larga y aleatoria para la base de datos (nunca la vas a escribir: solo va en el `.env`):

```
docker compose run --rm --no-deps backend python -c "import secrets; print(secrets.token_hex(24))"
```

`--no-deps` es importante: crea el *hash* sin arrancar todavía la base de datos.

**7. Configura:** `nano .env` y cambia estos valores (para guardar: Ctrl+O, Intro y Ctrl+X):

| Variable | Valor |
| --- | --- |
| `POSTGRES_PASSWORD` | la contraseña de la base de datos del paso 6. Solo se usa al crear la base de datos: no la cambies después |
| `APP_USUARIO` | tu usuario para entrar en la app |
| `APP_HASH_CONTRASENA` | la línea del paso 6, **con sus comillas simples** |
| `DOMINIO` | `tareas.tudominio.com`, sin `https://` |
| `ZONA_HORARIA_COPIAS` | tu zona horaria para la copia de cada noche (por defecto, `Europe/Madrid`) |
| `COMPOSE_FILE` | quita la `#` del principio de la línea: así se abren los puertos 80 y 443 |

**8. Arráncala.** La primera vez tarda unos minutos:

```
docker compose up -d --build
docker compose ps
docker compose logs -f caddy
```

Los cuatro contenedores (`db`, `backend`, `caddy`, `copias`) tienen que estar `running`, y en los registros de Caddy se ve cómo consigue el certificado (Ctrl+C para salir). Abre `https://tareas.tudominio.com` y entra.

**9. En el móvil Android:** abre la dirección en Chrome, entra y elige **Instalar app** en el menú.

### Actualizar a una versión nueva

Haz antes una copia; los cambios de la base de datos se aplican solos al arrancar el backend.

```
cd ~/ProyectoPrivateTasks
docker compose exec copias copia
git pull
docker compose up -d --build
docker image prune -f
```

La app abierta no se recarga sola: enseña **«Hay una versión nueva · Actualizar»**.

### Copias de seguridad

El contenedor `copias` hace una copia **cada día a las 4:00** y guarda las de los **últimos 14 días**. Las copias se quedan en el servidor: bájate una a tu ordenador de vez en cuando ([DESPLIEGUE.md](DESPLIEGUE.md), apartado 4).

| Qué | Comando |
| --- | --- |
| Hacer una copia ahora | `docker compose exec copias copia` |
| Ver las copias | `docker compose exec copias restaurar` |
| Recuperar una (**sustituye todos los datos actuales**; pide escribir `SI`) | `docker compose exec copias restaurar privatetasks-2026-11-22-0400.dump` y después `docker compose restart backend` |

### Si algo no funciona

| Qué pasa | Qué mirar |
| --- | --- |
| El navegador dice que el certificado no es válido | El dominio aún no apunta al servidor (`nslookup`), o los puertos 80 y 443 están cerrados (`ufw` o el cortafuegos del proveedor). Mira `docker compose logs caddy`. |
| Error 502 | El backend no responde. Justo después de arrancar es normal unos segundos. Si sigue, mira `docker compose logs backend`. |
| El backend dice `APP_HASH_CONTRASENA no parece un hash de Argon2` | El *hash* se pegó sin sus comillas simples. |
| Otra cosa | `docker compose ps` dice qué está en marcha, y `docker compose logs NOMBRE` lo que dice cada contenedor. Más casos en [DESPLIEGUE.md](DESPLIEGUE.md), apartado 6. |

## Pruebas

Tres niveles, de lo pequeño a lo grande ([ARQUITECTURA.md](ARQUITECTURA.md), apartado 9, dice qué pruebas vigilan cada regla):

| Qué | Cuántas | Comando (con `docker compose up` en marcha) |
| --- | --- | --- |
| Reglas del backend (pytest) | 271 | `docker compose exec backend pytest` |
| Piezas de la pantalla (Vitest) | 536 | `docker compose exec frontend npx vitest run` |
| Recorridos completos en un Chromium real (Playwright), contra la versión de producción | 52 | `docker compose -f compose.e2e.yml run --rm e2e` y después `docker compose -f compose.e2e.yml down -v` |

Las pruebas de Playwright van en su propio entorno desechable (con su base de datos en memoria): nunca tocan tus datos. Las capturas de este README se hacen igual, con datos inventados: `docker compose -f compose.e2e.yml run --rm e2e npx playwright test --config playwright.capturas.config.ts`.

## Tecnología

| Parte | Tecnología |
| --- | --- |
| Backend | Python, FastAPI, SQLAlchemy, Alembic |
| Base de datos | PostgreSQL |
| Frontend | React, TypeScript, Vite, TanStack Query, dnd-kit, iconos Lucide, react-i18next |
| Instalable y sin conexión | vite-plugin-pwa (service worker), IndexedDB |
| Servidor | Docker Compose, Caddy (HTTPS automático) |

## Cómo se hizo

El proyecto se ha construido paso a paso, en fases pequeñas. Los documentos de trabajo:

| Archivo | Qué es |
| --- | --- |
| [spec.md](spec.md) | Qué hace la app, sus reglas y qué pasa cuando algo falla |
| [plan.md](plan.md) y [todo.md](todo.md) | Las fases y la lista de tareas de cada una |
| [ARQUITECTURA.md](ARQUITECTURA.md) | Cómo funciona por dentro y las decisiones tomadas por el camino |
| [APRENDIZAJE.md](APRENDIZAJE.md) | Lo aprendido en cada fase |
| [CLAUDE.md](CLAUDE.md) | Las instrucciones para el asistente de programación con IA (Claude Code) con el que se ha construido |

## Licencia

[MIT](LICENSE)
