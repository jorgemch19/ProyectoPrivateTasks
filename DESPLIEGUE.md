# Private Tasks — guía del servidor

Cómo instalar la app en un servidor, actualizarla y hacer y recuperar copias de seguridad.

Sirve para dos tipos de servidor. Los archivos son los mismos y solo cambia el `.env`:

| | Servidor con **EasyPanel** | Servidor **Ubuntu sin panel** |
| --- | --- | --- |
| Quién pone el HTTPS | EasyPanel | Caddy, el contenedor `caddy` de la app |
| `DOMINIO` en el `.env` | `:80` | `tareas.tudominio.com` |
| Apartado de esta guía | [2A](#2a-instalar-en-easypanel) | [2B](#2b-instalar-en-ubuntu-sin-panel) |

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

1. Consigues la parte pública de la llave. En EasyPanel te la muestra él mismo; en Ubuntu la creas tú (apartado 2B).
2. En GitHub: tu repositorio → **Settings** → **Deploy keys** → **Add deploy key**.
3. Pégala y **no** marques "Allow write access".

Si el repositorio es público, sáltate este paso.

---

## 2A. Instalar en EasyPanel

EasyPanel ya tiene su propia puerta (Traefik) en los puertos 80 y 443 y pone el HTTPS. Caddy queda detrás, en HTTP, repartiendo entre la app y la API.

Los nombres de los botones pueden variar un poco según la versión de EasyPanel.

1. **Crea un proyecto**, por ejemplo `privatetasks`.
2. Dentro, **crea un servicio de tipo Compose**.
3. **Origen: Git.**
   - Repositorio: `git@github.com:TU_USUARIO/ProyectoPrivateTasks.git`. Si es privado, usa esta forma (SSH).
   - Rama: `main`.
   - **Build Path:** `/`
   - **Docker Compose File:** `compose.prod.yml`
   - Si el repositorio es privado, EasyPanel te muestra una clave SSH. Añádela en GitHub como clave de despliegue (apartado 1.3). La clave es propia de cada servicio: si la regeneras o creas otro servicio, hay que cambiarla también en GitHub.
4. **Variables de entorno.** Están en el apartado Environment **del servicio**. Si está vacío, pega el contenido de `.env.example`. Pon los valores **antes del primer Deploy**:
   - `POSTGRES_USER` y `POSTGRES_DB` = déjalos como están.
   - `POSTGRES_PASSWORD` = la contraseña del apartado 1.2. Solo se usa al crear la base de datos: cambiarla aquí después no cambia la de verdad y el backend dejaría de conectar.
   - `APP_USUARIO` = tu usuario para entrar en la app.
   - `APP_HASH_CONTRASENA` = la línea del apartado 1.2, **con las comillas simples**.
   - `DOMINIO=:80` (déjalo así).
   - `ZONA_HORARIA_COPIAS` = tu zona horaria (por defecto, `Europe/Madrid`).
   - `COMPOSE_FILE` = no la actives: es solo para Ubuntu sin panel.
   - Activa **Create .env file** y guarda. Sin eso, Docker Compose no ve las variables.
5. **Deploy.** La primera vez tarda unos minutos, porque construye las imágenes. En los registros (Logs) de `backend` debe salir `Application startup complete`.
6. **Dominio.** Añade un dominio con estos datos:
   - Host: `tareas.tudominio.com`
   - Servicio: `caddy`
   - Puerto: `80`
   - Protocolo interno: HTTP
   - Las dos rutas: `/`
   - HTTPS activado

   No añadas dominio a ningún otro servicio: la base de datos y el backend no deben verse desde fuera.
7. Abre `https://tareas.tudominio.com` y entra con tu usuario.

### Comandos en EasyPanel

En EasyPanel no escribes `docker compose`: los contenedores tienen nombres que pone él. Para usar los comandos de los apartados 4 y 5:

1. Entra por SSH al servidor: `ssh root@IP-DEL-SERVIDOR`.
2. Busca el nombre del contenedor:

   ```
   COPIAS=$(docker ps --format '{{.Names}}' | grep copias)
   BACKEND=${COPIAS/copias/backend}
   echo "$COPIAS  $BACKEND"
   ```

   Tienen que salir **dos nombres**, uno con `copias` y otro con `backend`. Si salen más, hay otro proyecto con un contenedor parecido: escribe a mano los nombres de esta app. Estas variables se pierden al cerrar la sesión SSH.

3. Usa estos comandos en lugar de los de la guía:

   | Donde la guía dice | En EasyPanel |
   | --- | --- |
   | `docker compose exec copias copia` | `docker exec -it $COPIAS copia` |
   | `docker compose exec copias restaurar NOMBRE` | `docker exec -it $COPIAS restaurar NOMBRE` |
   | `docker compose restart backend` | `docker restart $BACKEND` |
   | `docker compose logs copias` | `docker logs $COPIAS` |
   | `docker compose cp copias:/copias/NOMBRE .` | `docker cp $COPIAS:/copias/NOMBRE .` |
   | `docker compose cp NOMBRE copias:/copias/` | `docker cp NOMBRE $COPIAS:/copias/` |

   Para `scp`, el archivo estará en la carpeta desde la que ejecutes `docker cp` (con `root`, normalmente `/root`), no en `~/ProyectoPrivateTasks`.

---

## 2B. Instalar en Ubuntu sin panel

Para Ubuntu 24.04 o 22.04, recién instalado. Aquí Caddy ocupa los puertos 80 y 443 y consigue el certificado HTTPS él solo (Let's Encrypt).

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
| `COMPOSE_FILE` | quita la `#` del principio: así se abren los puertos 80 y 443 |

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

**En Ubuntu sin panel:**

```
cd ~/ProyectoPrivateTasks
docker compose exec copias copia
git pull
docker compose up -d --build
docker image prune -f
```

El último comando borra las imágenes viejas que ya no se usan, para que no se llene el disco.

**En EasyPanel:** haz la copia (apartado 4) y pulsa **Deploy** en el servicio. EasyPanel descarga el código nuevo y reconstruye.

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

## 5. Mudarse de servidor (por ejemplo, de EasyPanel a Ubuntu sin panel)

Los datos viajan en una copia de seguridad:

1. **En el servidor viejo**, haz una copia y bájala a tu ordenador (apartado 4).
2. **En el servidor nuevo**, instala la app (apartado 2B). Para el paso 3, la app tiene que estar arrancada.
3. Sube la copia al servidor nuevo y recupérala (apartado 4, "Recuperar una copia que está en tu ordenador").
4. Cambia el **registro DNS A** del dominio para que apunte a la **IP del servidor nuevo**. Cuando el cambio llegue, Caddy conseguirá el certificado solo. Mientras tanto, `docker compose logs caddy` mostrará reintentos; es normal.
5. Comprueba que entras y que están tus tareas. Después, **detén** la app en el servidor viejo (en EasyPanel, **Stop**). No la borres hasta llevar unos días bien en el nuevo: borrar el servicio en EasyPanel es definitivo, y las copias que haya allí se pueden perder con él.

---

## 6. Si algo no funciona

| Qué pasa | Qué mirar |
| --- | --- |
| `Falta DOMINIO en el .env` | Falta la variable `DOMINIO` en el `.env` (o en las variables de entorno de EasyPanel). |
| `Cannot access repository` (EasyPanel) | La URL tiene que empezar por `git@`, y la clave que muestra EasyPanel tiene que estar en **Deploy keys** de este repositorio. Guarda el origen otra vez después de añadirla. |
| `Cannot find /compose.prod.yml` (EasyPanel) | Revisa la rama (`main`), el Build Path (`/`) y el nombre del archivo, sin barra ni espacios. |
| `The "POSTGRES_USER" variable is not set` (EasyPanel) | Las variables no llegan: ponlas en el servicio, activa **Create .env file** y guarda. |
| El navegador dice que el certificado no es válido (Ubuntu sin panel) | El dominio aún no apunta al servidor (`nslookup`), o los puertos 80 y 443 están cerrados (`ufw` o el cortafuegos del proveedor). Mira `docker compose logs caddy`. |
| Error 502 | El backend no responde. Justo después de arrancar es normal durante unos segundos. Si sigue, mira `docker compose logs backend`. |
| El backend no arranca y dice `APP_HASH_CONTRASENA no parece un hash de Argon2` | El hash se pegó sin las comillas simples. |
| No sé qué está pasando | `docker compose ps` muestra qué contenedores están en marcha, y `docker compose logs NOMBRE` muestra lo que dice cada uno. |
