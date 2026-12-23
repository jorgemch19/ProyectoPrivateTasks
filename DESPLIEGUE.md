# Private Tasks — guía del servidor

Cómo instalar la app en un servidor, actualizarla y hacer y recuperar copias de seguridad.

Para un servidor Ubuntu con tu propio dominio. El HTTPS lo pone Caddy, uno de los contenedores de la app.

¿Tu servidor ya tiene su propio Caddy, en la red de Docker `proxy_net`, que da el HTTPS a todas tus apps? Entonces sigue el **apartado 7**.

La app son cuatro contenedores, definidos en `compose.prod.yml`:

| Contenedor | Qué hace |
| --- | --- |
| `db` | PostgreSQL, guarda los datos |
| `backend` | La API |
| `caddy` | La puerta: sirve la app y reenvía `/api` al backend |
| `copias` | Copia de seguridad automática cada día a las 4:00 |

> En los comandos, `tareas.tudominio.com` es un ejemplo: usa tu dominio. `TU_USUARIO` es tu usuario de GitHub.

---

## 1. Antes de empezar

### 1.1 El dominio

En el panel de tu dominio (donde lo compraste), crea un **registro DNS de tipo A**:

| Tipo | Nombre | Valor |
| --- | --- | --- |
| A | `tareas` (o el subdominio que quieras) | la IP de tu servidor |

Puede tardar desde unos minutos hasta unas horas en funcionar. Para comprobarlo, ejecuta en tu ordenador `nslookup tareas.tudominio.com`: tiene que salir la IP del servidor.

### 1.2 Tu contraseña y la de la base de datos

Estos dos comandos se ejecutan **en tu ordenador**, dentro de la carpeta del proyecto y con la app de desarrollo instalada.

**Hash de tu contraseña de la app.** Te la pide dos veces y no se ve al escribir:

```
docker compose run --rm backend python -m app.comandos.crear_hash
```

Te da una línea `APP_HASH_CONTRASENA='$argon2id$...'`. Guárdala para el `.env` del servidor **con las comillas simples**.

**Contraseña de la base de datos.** Es una contraseña larga y aleatoria. Nunca la vas a escribir a mano, solo va en el `.env`:

```
docker compose run --rm backend python -c "import secrets; print(secrets.token_hex(24))"
```

### 1.3 Clave de despliegue (si el repositorio de GitHub es privado)

El servidor necesita permiso para descargar el código. Para eso se usa una **clave de despliegue** (*deploy key*), una llave que **solo sirve para leer este repositorio**:

1. Creas la llave en el servidor y copias su parte pública (apartado 2, «Descargar el código»).
2. En GitHub: tu repositorio → **Settings** → **Deploy keys** → **Add deploy key**.
3. Pégala y **no** marques "Allow write access".

Si el repositorio es público, sáltate este paso.

---

## 2. Instalar en Ubuntu

Para Ubuntu 24.04 o 22.04, recién instalado. Caddy ocupa los puertos 80 y 443 y consigue el certificado HTTPS él solo (Let's Encrypt).

### Entrar y actualizar

Desde tu ordenador (PowerShell sirve; `ssh` viene con Windows 10 y 11):

```
ssh root@IP-DEL-SERVIDOR
```

Si es la primera vez, conviene crear un usuario normal con permiso de administrador y usar ese en vez de `root`. Cambia `usuario` por el nombre que quieras:

```
adduser usuario
usermod -aG sudo usuario
exit
ssh usuario@IP-DEL-SERVIDOR
```

Instala las actualizaciones:

```
sudo apt update && sudo apt upgrade -y
```

### Cortafuegos

Deja pasar solo SSH, HTTP y HTTPS:

```
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443
sudo ufw enable
```

`ufw enable` avisa de que puede cortar la conexión SSH. No la corta, porque ya has permitido OpenSSH. Responde `y`.

Si tu proveedor tiene además un cortafuegos en su panel web, abre ahí también los puertos 22, 80 y 443.

### Docker

Se instala desde el repositorio oficial de Docker, no con el paquete `docker.io` de Ubuntu. Ese paquete suele ir atrasado y a veces no trae `docker compose`. Si estos pasos dejan de funcionar, los actuales están en https://docs.docker.com/engine/install/ubuntu/.

```
sudo apt install -y ca-certificates curl git
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

Para usar `docker` sin escribir `sudo` cada vez, añade tu usuario al grupo `docker`. Después sal y vuelve a entrar por SSH:

```
sudo usermod -aG docker $USER
exit
```

Comprueba que funciona. Tiene que salir un número de versión:

```
docker compose version
```

### Descargar el código

**Si el repositorio es privado**, primero crea la clave de despliegue en el servidor y añádela en GitHub (apartado 1.3):

```
mkdir -p ~/.ssh && chmod 700 ~/.ssh
ssh-keygen -t ed25519 -f ~/.ssh/privatetasks -N "" -C "servidor-privatetasks"
cat ~/.ssh/privatetasks.pub
```

Copia la línea que sale (empieza por `ssh-ed25519`) en GitHub. Después dile al servidor que use esa llave con GitHub:

```
printf 'Host github.com\n  IdentityFile ~/.ssh/privatetasks\n' >> ~/.ssh/config
```

Descarga el código. Usa la forma `git@...` si el repositorio es privado, o `https://github.com/...` si es público:

```
cd ~
git clone git@github.com:TU_USUARIO/ProyectoPrivateTasks.git
cd ProyectoPrivateTasks
```

La primera vez, SSH pregunta si te fías de `github.com` (`Are you sure you want to continue connecting?`). Escribe `yes`.

### Configurar y arrancar

```
cp .env.example .env
nano .env
```

Cambia estos valores. Para guardar en `nano`: Ctrl+O, Intro y Ctrl+X.

| Variable | Valor |
| --- | --- |
| `POSTGRES_PASSWORD` | la contraseña del apartado 1.2 |
| `APP_USUARIO` | tu usuario para entrar en la app |
| `APP_HASH_CONTRASENA` | la línea del apartado 1.2, con las comillas simples |
| `DOMINIO` | `tareas.tudominio.com`, sin `https://` |
| `COMPOSE_FILE` | quita la `#` del principio: sin eso, arrancaría la versión de desarrollo |

Arranca. La primera vez tarda unos minutos:

```
docker compose up -d --build
```

Comprueba que los cuatro contenedores están `running` y mira cómo Caddy consigue el certificado (Ctrl+C para salir de los registros):

```
docker compose ps
docker compose logs -f caddy
```

Abre `https://tareas.tudominio.com` y entra con tu usuario.

---

## 3. Actualizar a una versión nueva

Las migraciones (cambios en las tablas) se aplican solas cuando arranca el backend. Aun así, **haz siempre antes una copia de seguridad**: si algo sale mal, puedes volver atrás.

```
cd ~/ProyectoPrivateTasks
docker compose exec copias copia
git pull
docker compose up -d --build
docker image prune -f
```

El último comando borra las imágenes viejas que ya no se usan, para que no se llene el disco.

**En el móvil (y en el ordenador) con la app abierta o instalada:** la versión nueva no aparece sola. La app la descarga por su cuenta y, cuando la tiene, sale arriba el aviso «Hay una versión nueva · **Actualizar**». Al pulsarlo, se recarga con la nueva. La app la busca al abrirse y, si se queda abierta, cada hora. Si tienes prisa, cierra la app y vuelve a abrirla.

---

## 4. Copias de seguridad

### Copias automáticas

El contenedor `copias` hace una copia **cada día a las 4:00**, a la hora de `ZONA_HORARIA_COPIAS`. Cada copia es un archivo nuevo: `privatetasks-AAAA-MM-DD-HHMM.dump`. Cuando se hace una copia, se borran las de **más de 14 días**, así que siempre hay unas 14.

Si una copia falla, no se borra ninguna antigua. Para ver cómo han ido:

```
docker compose logs copias
```

### Hacer una copia ahora

```
docker compose exec copias copia
```

### Ver las copias que hay

```
docker compose exec copias restaurar
```

Sin el nombre de una copia, no recupera nada: solo las lista.

### Bajar una copia a tu ordenador

Las copias están en el propio servidor. **Si el disco del servidor se estropea, se pierden con él.** Bájate una de vez en cuando:

1. En el servidor, saca la copia del contenedor a la carpeta del proyecto:

   ```
   docker compose cp copias:/copias/privatetasks-2026-11-22-0400.dump .
   ```

2. En tu ordenador, en PowerShell:

   ```
   scp usuario@IP-DEL-SERVIDOR:~/ProyectoPrivateTasks/privatetasks-2026-11-22-0400.dump .
   ```

3. En el servidor, borra el archivo de la carpeta del proyecto. Ya está en tu ordenador y sigue dentro del contenedor:

   ```
   rm privatetasks-2026-11-22-0400.dump
   ```

### Recuperar una copia

**Sustituye todos los datos actuales** por los de la copia. Antes de hacerlo, pide confirmación: hay que escribir `SI`.

```
docker compose exec copias restaurar privatetasks-2026-11-22-0400.dump
docker compose restart backend
```

- Si algo falla a mitad, no se cambia nada: la recuperación es "todo o nada".
- Reiniciar el backend pone las tablas al día si la copia es de una versión anterior de la app.
- Las sesiones también vuelven a como estaban en la copia. Es posible que tengas que volver a iniciar sesión.

### Recuperar una copia que está en tu ordenador

1. Súbela al servidor desde tu ordenador:

   ```
   scp privatetasks-2026-11-22-0400.dump usuario@IP-DEL-SERVIDOR:~/ProyectoPrivateTasks/
   ```

2. En el servidor, métela en el contenedor y recupérala como en el apartado anterior:

   ```
   docker compose cp privatetasks-2026-11-22-0400.dump copias:/copias/
   docker compose exec copias restaurar privatetasks-2026-11-22-0400.dump
   docker compose restart backend
   ```

---

## 5. Mudarse de servidor

Los datos viajan en una copia de seguridad:

1. **En el servidor viejo**, haz una copia y bájala a tu ordenador (apartado 4).
2. **En el servidor nuevo**, instala la app (apartado 2). Para el paso 3, la app tiene que estar arrancada.
3. Sube la copia al servidor nuevo y recupérala (apartado 4, "Recuperar una copia que está en tu ordenador").
4. Cambia el **registro DNS A** del dominio para que apunte a la **IP del servidor nuevo**. Cuando el cambio llegue, Caddy conseguirá el certificado solo. Mientras tanto, `docker compose logs caddy` mostrará reintentos; es normal.
5. Comprueba que entras y que están tus tareas. Después, **detén** la app en el servidor viejo (`docker compose stop`). No la borres hasta llevar unos días bien en el nuevo: las copias que haya allí se perderían con ella.

---

## 6. Si algo no funciona

| Qué pasa | Qué mirar |
| --- | --- |
| `Falta DOMINIO en el .env` | Falta la variable `DOMINIO` en el `.env`. |
| El navegador dice que el certificado no es válido | El dominio aún no apunta al servidor (`nslookup`), o los puertos 80 y 443 están cerrados (`ufw` o el cortafuegos del proveedor). Mira `docker compose logs caddy`. |
| Error 502 | El backend no responde. Justo después de arrancar es normal durante unos segundos. Si sigue, mira `docker compose logs backend`. |
| El backend no arranca y dice `APP_HASH_CONTRASENA no parece un hash de Argon2` | El hash se pegó sin las comillas simples. |
| No sé qué está pasando | `docker compose ps` muestra qué contenedores están en marcha, y `docker compose logs NOMBRE` muestra lo que dice cada uno. |

---

## 7. Instalar detrás de tu propio Caddy (red `proxy_net`)

Para un VPS que **ya tiene Docker y un Caddy** que da el HTTPS a todas tus apps, conectado a la red de Docker `proxy_net`. Se usa `docker-compose.vps.yml` en vez de `compose.prod.yml`:

```
navegador ─HTTPS─► tu Caddy ─proxy_net─► privatetasks_web ─interna─► privatetasks_backend ─► privatetasks_db
```

| Contenedor | Redes |
| --- | --- |
| `privatetasks_web` (sirve la app y reenvía `/api`) | `proxy_net` e interna |
| `privatetasks_backend`, `privatetasks_db`, `privatetasks_copias` | solo la interna (`privatetasks_interna`) |

Ningún contenedor abre puertos en el servidor. Los datos se guardan en la carpeta `data/` del proyecto: `data/postgres` (la base de datos) y `data/copias` (las copias de seguridad).

### Pasos

1. **El dominio** apunta a la IP del servidor (apartado 1.1).
2. **Comprueba la red de tu Caddy.** Tiene que salir una línea con `proxy_net`:

   ```
   docker network ls --filter name=proxy_net
   ```

3. **Descarga el código** (apartado 2, «Descargar el código»).
4. **El `.env`:**

   ```
   cp .env.example .env
   nano .env
   ```

   | Variable | Valor |
   | --- | --- |
   | `POSTGRES_PASSWORD` | la contraseña del apartado 1.2 |
   | `APP_USUARIO` | tu usuario para entrar en la app |
   | `APP_HASH_CONTRASENA` | la línea del apartado 1.2, con las comillas simples |
   | `COMPOSE_FILE` | quita la `#` de la línea `COMPOSE_FILE=docker-compose.vps.yml` (no la de `compose.prod.yml`) |

   **No hace falta poner tu dominio** en ninguna variable (`DOMINIO` se ignora). La app y la API van por la misma dirección, así que no hay CORS ni lista de orígenes. La cookie de sesión no lleva dominio, y ya va marcada como segura (`COOKIE_SEGURA: "true"` está fijo en `docker-compose.vps.yml`). Tu dominio solo va en el Caddyfile de tu Caddy.

5. **Arranca.** La primera vez tarda unos minutos. `--wait` espera a que todo esté en marcha:

   ```
   docker compose up -d --build --wait
   docker compose ps
   ```

   Los cuatro contenedores tienen que estar `running`, y `db` y `backend` además `healthy`.

6. **Conecta tu Caddy.** Añade al Caddyfile de **tu** Caddy (no al de este proyecto), con tu dominio:

   ```
   tareas.tudominio.com {
   	reverse_proxy privatetasks_web:80
   }
   ```

   Y recárgalo. Si tu contenedor de Caddy se llama `caddy` y su Caddyfile está en el sitio normal:

   ```
   docker exec caddy caddy reload --config /etc/caddy/Caddyfile
   ```

7. Abre `https://tareas.tudominio.com` y entra.

### La IP real y el bloqueo por intentos

El bloqueo tras 5 intentos fallidos va por IP, así que la app necesita la IP real del navegador. Pasa por tres manos, y cada una solo se fía de la anterior:

1. **Tu Caddy** escribe la IP de quien se le conecta en la cabecera `X-Forwarded-For`. Si el navegador había escrito una inventada, la sustituye. Es lo que hace Caddy por defecto: **no le añadas `trusted_proxies`**, salvo que delante de él haya otro proxy (por ejemplo, Cloudflare).
2. **El Caddy de la app** (`privatetasks_web`) se cree esa cabecera solo si llega desde una red privada de Docker (`PROXIES_DE_CONFIANZA: private_ranges`). Desde internet no se puede llegar a él.
3. **El backend** (Uvicorn, con `--proxy-headers --forwarded-allow-ips` e `IPS_PROXY_CONFIANZA`) se la cree solo si llega desde la red interna de la app.

### Comandos

Son los mismos de los apartados 3 y 4, porque los servicios se llaman igual (`copias`, `backend`, `db`). La única diferencia es `web`, que aquí se llama `privatetasks_web`: por ejemplo, `docker compose logs privatetasks_web`.

Para **bajar una copia** no hace falta sacarla del contenedor: ya está en `data/copias`. En tu ordenador:

```
scp usuario@IP-DEL-SERVIDOR:~/ProyectoPrivateTasks/data/copias/privatetasks-2026-11-22-0400.dump .
```

`docker compose down`, incluso con `-v`, **no borra** la carpeta `data/`. Lo único que borra los datos es borrar esa carpeta.

### Al reiniciar el servidor

Docker vuelve a arrancar los cuatro contenedores solo (`restart: unless-stopped`), pero todos a la vez: en un reinicio no espera a que la base de datos esté lista. Si el backend llega antes, falla y Docker lo vuelve a intentar a los pocos segundos. En `docker compose ps` puede salir `Restarting` durante unos segundos; es normal.

### Si algo no funciona

| Qué pasa | Qué mirar |
| --- | --- |
| `network proxy_net declared as external, but could not be found` | La red de tu Caddy no existe o se llama de otra forma (`docker network ls`). |
| `Pool overlaps with other one on this address space` | Otra red del servidor ya usa la subred `172.30.77.0/24`. Pon otra libre en el `.env`: `SUBRED_INTERNA=172.30.78.0/24`. |
| `container name "/privatetasks_web" is already in use` | Ya hay un contenedor con ese nombre, quizá de una instalación anterior con `compose.prod.yml`: `docker ps -a`. |
| Tu Caddy da error 502 | No encuentra `privatetasks_web`: el contenedor no está en marcha (`docker compose ps`), o tu Caddy no está en `proxy_net`. |
| El backend dice `no pg_hba.conf entry for host` | El primer arranque de la base de datos se cortó a medias. **Solo si aún no tienes datos**: `docker compose down`, borra `data/postgres` y vuelve a arrancar. |
| Todos los inicios de sesión salen con la misma IP en `docker compose logs backend` | Tu Caddy no está enviando la IP real (mira si tiene `trusted_proxies`). |
