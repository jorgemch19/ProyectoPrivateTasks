# Private Tasks

**A self-hosted task manager and calendar. Your tasks live on your own server: no Google, no third-party services, no tracking.**

[Leer en español](README.es.md)

![Private Tasks on a computer: lists as columns, with dates, starred and overdue tasks](docs/capturas/tareas-en.png)

Private Tasks replaces Google Tasks for one person. You install your own copy on a small server, and use it from the browser on your computer and as an installable app on your Android phone.

## Features

- **Lists** shown side by side as columns, each with its own icon and colour. Hide the ones you don't need right now.
- **Tasks** with a description, a date and an optional time, plus **subtasks** (one level).
- **Star** the important ones and see them all together in **Starred**.
- **Drag** tasks and lists to put them in your order, or sort a list **by date**.
- **Undo** for 5 seconds after completing, deleting or moving something.
- **Calendar** with month, week and day views. Create tasks straight from a day.
- **Search** that filters what you're looking at as you type.
- **Settings:** light, dark or automatic theme; English or Spanish; your time zone; and the list of signed-in devices, to sign any of them out.
- **On your phone:** one list at a time (swipe between them), installable from Chrome, and **works offline** in read-only mode.

| Calendar | Dark theme | Phone |
| --- | --- | --- |
| ![Month view with today's tasks open on the right](docs/capturas/calendario-en.png) | ![The tasks screen in the dark theme](docs/capturas/tareas-oscuro-en.png) | ![One list at a time on a phone](docs/capturas/movil-en.png) |

## Privacy

- Your data never leaves your server. The font is served from your server too, so not even Google Fonts sees you.
- There is no sign-up and only one user: you. Your username and a hash of your password live in the server's `.env` file, never the password itself.
- No analytics, no tracking, no external services.

## Status

Version 1 is nearly finished. It is in daily use on a server with EasyPanel. The install steps for a fresh Ubuntu server below have **not yet been tested end to end on a real server**. If something doesn't work, please open an issue.

## Try it on your computer

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows or macOS) or Docker Engine (Linux), and Git.

```
git clone https://github.com/jorgemch19/ProyectoPrivateTasks.git
cd ProyectoPrivateTasks
cp .env.example .env
```

Create the hash of the password you'll use to sign in. It asks for the password twice (nothing shows while you type):

```
docker compose run --rm --no-deps backend python -m app.comandos.crear_hash
```

Open `.env` in a text editor and change:

- `APP_USUARIO`: the username you want.
- `APP_HASH_CONTRASENA`: paste the whole line the command printed, **with its single quotes**.
- `POSTGRES_PASSWORD`: any password made of letters and numbers.

Start it (the first time takes a few minutes):

```
docker compose up
```

Open http://localhost:5173 and sign in. This is the development setup: it reloads when the code changes. To stop it, press Ctrl+C.

## Install it on a server (Ubuntu with your own domain)

For a fresh Ubuntu 24.04 or 22.04 server. Caddy, included in the app, gets and renews the HTTPS certificate on its own (Let's Encrypt). For a server with **EasyPanel**, moving to a new server and more detail, see the full guide in Spanish: [DESPLIEGUE.md](DESPLIEGUE.md).

**1. Point your domain at the server.** In your domain's DNS settings, add an **A record**: name `tasks` (or any subdomain), value the server's IP address. Check it from your computer with `nslookup tasks.yourdomain.com`.

**2. Sign in to the server and update it.** Replace `user` with your user (it's better not to use `root` every day):

```
ssh user@SERVER-IP
sudo apt update && sudo apt upgrade -y
```

**3. Firewall:** allow only SSH, HTTP and HTTPS. `ufw enable` warns that it may cut your SSH connection; it won't, because SSH is allowed. Answer `y`.

```
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443
sudo ufw enable
```

If your provider also has a firewall in its web panel, open ports 22, 80 and 443 there too.

**4. Docker**, from Docker's official repository (current steps: https://docs.docker.com/engine/install/ubuntu/):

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

Sign in again (`ssh user@SERVER-IP`) and check that `docker compose version` prints a version number.

**5. Download the app:**

```
git clone https://github.com/jorgemch19/ProyectoPrivateTasks.git
cd ProyectoPrivateTasks
cp .env.example .env
```

**6. Passwords.** The hash of your password for the app (it asks twice; nothing shows while you type):

```
docker compose run --rm --no-deps backend python -m app.comandos.crear_hash
```

And a long random password for the database (you'll never type it, it only goes in `.env`):

```
docker compose run --rm --no-deps backend python -c "import secrets; print(secrets.token_hex(24))"
```

`--no-deps` matters: it creates the hash without starting the database yet.

**7. Configure:** `nano .env` and change these values (to save: Ctrl+O, Enter, Ctrl+X):

| Variable | Value |
| --- | --- |
| `POSTGRES_PASSWORD` | the database password from step 6. It is only used when the database is created: don't change it afterwards |
| `APP_USUARIO` | your username for the app |
| `APP_HASH_CONTRASENA` | the line from step 6, **with its single quotes** |
| `DOMINIO` | `tasks.yourdomain.com`, without `https://` |
| `ZONA_HORARIA_COPIAS` | your time zone for the nightly backup, e.g. `Europe/London` |
| `COMPOSE_FILE` | remove the `#` at the start of the line: this opens ports 80 and 443 |

**8. Start it.** The first time takes a few minutes:

```
docker compose up -d --build
docker compose ps
docker compose logs -f caddy
```

The four containers (`db`, `backend`, `caddy`, `copias`) should be `running`, and the Caddy logs show it getting the certificate (Ctrl+C to leave the logs). Open `https://tasks.yourdomain.com` and sign in.

**9. On your Android phone:** open the address in Chrome, sign in, and choose **Install app** from the menu.

### Update to a new version

Make a backup first; database changes are applied automatically when the backend starts.

```
cd ~/ProyectoPrivateTasks
docker compose exec copias copia
git pull
docker compose up -d --build
docker image prune -f
```

Open apps don't reload by themselves: they show **"New version available · Update"**.

### Backups

The `copias` container makes a backup **every day at 4:00** and keeps the last **14 days**. The backups stay on the server, so download one to your computer from time to time ([DESPLIEGUE.md](DESPLIEGUE.md), section 4).

| What | Command |
| --- | --- |
| Make a backup now | `docker compose exec copias copia` |
| List the backups | `docker compose exec copias restaurar` |
| Restore one (**replaces all current data**; asks you to type `SI`) | `docker compose exec copias restaurar privatetasks-2026-11-22-0400.dump` and then `docker compose restart backend` |

### If something doesn't work

| What happens | What to check |
| --- | --- |
| The browser says the certificate isn't valid | The domain doesn't point to the server yet (`nslookup`), or ports 80 and 443 are closed (`ufw` or the provider's firewall). Look at `docker compose logs caddy`. |
| Error 502 | The backend isn't answering. Right after starting, that's normal for a few seconds. If it lasts, look at `docker compose logs backend`. |
| The backend says `APP_HASH_CONTRASENA no parece un hash de Argon2` | The hash was pasted without its single quotes. |
| Anything else | `docker compose ps` shows what's running, and `docker compose logs NAME` shows what each container says. |

## Tests

Three levels, from small to large ([ARQUITECTURA.md](ARQUITECTURA.md), section 9, lists which tests check each rule):

| What | How many | Command (with `docker compose up` running) |
| --- | --- | --- |
| Backend rules (pytest) | 271 | `docker compose exec backend pytest` |
| Screen pieces (Vitest) | 536 | `docker compose exec frontend npx vitest run` |
| Full journeys in a real Chromium (Playwright), against the production build | 52 | `docker compose -f compose.e2e.yml run --rm e2e`, then `docker compose -f compose.e2e.yml down -v` |

The Playwright tests run in their own throwaway environment (their own database in memory), so they never touch your data. The screenshots in this README are made the same way, with made-up data: `docker compose -f compose.e2e.yml run --rm e2e npx playwright test --config playwright.capturas.config.ts`.

## Built with

| Part | Technology |
| --- | --- |
| Backend | Python, FastAPI, SQLAlchemy, Alembic |
| Database | PostgreSQL |
| Frontend | React, TypeScript, Vite, TanStack Query, dnd-kit, Lucide icons, react-i18next |
| Installable app and offline | vite-plugin-pwa (service worker), IndexedDB |
| Server | Docker Compose, Caddy (automatic HTTPS) |

## How it was made

The project was built step by step, in small phases. The working documents are in Spanish:

| File | What it is |
| --- | --- |
| [spec.md](spec.md) | What the app does, its rules and what happens when something fails |
| [plan.md](plan.md) and [todo.md](todo.md) | The phases and the checklist of each one |
| [ARQUITECTURA.md](ARQUITECTURA.md) | How it works inside, and the decisions taken along the way |
| [APRENDIZAJE.md](APRENDIZAJE.md) | What was learnt in each phase |
| [CLAUDE.md](CLAUDE.md) | Instructions for the AI coding assistant (Claude Code) used to build it |

## License

[MIT](LICENSE)
