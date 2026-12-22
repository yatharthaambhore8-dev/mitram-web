# Deployment

One container serves the website, the app, the robot's screen and the API. It needs PostgreSQL and an https address.

> The production mode was run and tested directly with Python on Windows. The Docker files follow the same steps but could not be built here, because Docker is not installed on the development computer.

## With Docker

```
cp .env.example .env       # fill in PUBLIC_URL, POSTGRES_PASSWORD and, if you have them, SMTP and TURN
docker compose up -d --build
```

The app listens on port 8000 of the server itself. Put an https proxy in front. With Caddy this is the whole configuration, including the certificate:

```
mitram.example.org {
    reverse_proxy 127.0.0.1:8000
}
```

Proxies must pass WebSocket connections on `/api/ws`. Caddy does this by default. Set `FORWARDED_ALLOW_IPS` to the proxy's address as the container sees it, so that sign-in limits count each visitor separately.

## Without Docker

```
npm run build
cd backend
python -m venv .venv
.venv/bin/pip install -r requirements.txt        # Windows: .venv\Scripts\pip
.venv/bin/alembic upgrade head                   # reads ../.env
.venv/bin/uvicorn app.main:app --port 8000 --proxy-headers
```

Use one worker. See *One server process* in [architecture.md](architecture.md).

## Hosted services

Any host that runs a container with WebSockets and does not put it to sleep will work. Reminders and offline warnings depend on a running process, so free plans that sleep are only suitable for a demonstration. Serverless platforms are not suitable for the API.

**Managed PostgreSQL** works if the database user owns the tables and may create the role `mitram_app`. Use the direct connection or a session pooler.

## Settings that matter

| Setting | Why |
|---|---|
| `ENVIRONMENT=production` | Secure cookies, no demo sign-in, no reset links on the page |
| `PUBLIC_URL` | Links in emails, and which website may open live connections |
| `SMTP_*` | Without it nobody can reset a password |
| `TURN_*` | Many mobile networks block direct calls. [coturn](https://github.com/coturn/coturn) is free to run yourself. The credentials are sent to signed-in users, so do not reuse them elsewhere |
| `SIMULATION_ENABLED=false` | Removes the buttons that create simulated events |

## The robot (Raspberry Pi)

The GPIO part has not been tested on hardware. Test each wire without mains voltage first. Relays for mains devices must be installed by a qualified electrician.

```
cd robot-agent
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python agent.py pair https://mitram.example.org ABCD2345
.venv/bin/python agent.py run        # test; afterwards install mitram-agent.service
.venv/bin/python agent.py kiosk      # the screen; add it to the desktop's autostart
```

The kiosk uses the agent's pairing. Do not type a new code on the screen, because a new pairing replaces the old one.

| Part | Default (BCM) | Setting |
|---|---|---|
| SOS button to ground | 17 | `SOS_PIN` |
| PIR motion sensor | 27 | `MOTION_PIN` |
| Relays | 22, 23, 24, 25 | `RELAY_PINS`, `RELAY_ACTIVE_LOW` |
| MPU-6050 | I2C, 0x68 | `IMU_ADDRESS`, `IMU_PLACE` |
| DS18B20 room temperature | 1-Wire | found automatically |

`IMU_PLACE=robot` reports that the robot itself has tipped over. `IMU_PLACE=worn` looks for a drop followed by an impact. That rule misses some falls and reports some knocks, so do not rely on it for safety.

On any computer, `python agent.py run --simulate` sends events marked as simulated.

## Backups

```
docker compose exec db pg_dump -U mitram mitram > mitram-backup.sql
```

Backups contain health information. Encrypt them and delete them on the same schedule as the records.
