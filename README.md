# MITRAM

*Apno Ka Saath, Har Pal.*

MITRAM is a home robot for elderly parents in India and **Care Connect**, the app their family uses from another city. This folder holds the public website, the caregiver app, the robot's own screen, the server, the database, the Raspberry Pi agent and the 3D model.

B.Tech final-year PBL project, MIT School of Computing, MIT Art, Design and Technology University, 2026–27.

MITRAM is an assistive student project. It does not replace medical care or emergency services.

## Run it

You need Node.js 22 or later and Python 3.12 or later. PostgreSQL is downloaded by the setup; nothing else has to be installed.

```
npm install
npm run setup     # Python packages, database, demo family
npm start         # then open http://localhost:5173
```

Sign in with the **Demo family** buttons at http://localhost:5173/login, or use:

| Person | Email | Password | Access |
|---|---|---|---|
| Priya, daughter | priya@mitram.demo | Mitram@Demo2026 | Owner |
| Rohan, son | rohan@mitram.demo | Mitram@Demo2026 | View only |

The people and readings are invented. `npm run seed` resets the demo family at any time.

### Show a call between the family and the robot

1. Sign in as Priya and open **Robot**. Choose **Create a pairing code**.
2. Open http://localhost:5173/device in a second window and type the code.
3. Press **Video call** in the first window and answer in the second.
4. Then try a message, a medicine due one minute from now, and the help button. Disconnect the network of the robot window: the medicine still rings, and the answer arrives later.

To use a real phone as the robot or the caregiver, the address must be https, because browsers only allow the camera and microphone there. See [docs/deployment.md](docs/deployment.md).

## Commands

| Command | What it does |
|---|---|
| `npm start` | Builds the website and serves it with the database and API. **Use this to show MITRAM**: it is the fast version visitors get |
| `npm run dev` | For changing the code; pages load slower. Database, API (port 8000) and website (port 5173). Add `-- --host` to reach it from other devices |
| `npm test` | API tests on a separate database, type check and production build |
| `npm run build` | Builds the website into `frontend/dist`. The API then serves it too |
| `npm run seed` | Resets the demo family |
| `npm run intro -- "film.mp4"` | Puts a new logo film on the website, compressed for the web, in place of the drawn opening |
| `npm run db` | Only the local PostgreSQL |

Local data is stored in `%LOCALAPPDATA%\mitram\pgdata` (Windows) or `~/.local/share/mitram/pgdata`, outside this folder, because OneDrive damages live database files.

## Where things are

| Folder | Contents |
|---|---|
| `frontend/src/pages/site` | Public website |
| `frontend/src/pages/app` | Care Connect |
| `frontend/src/device` | The robot's screen |
| `frontend/src/locales` | English, Hindi and Marathi. A missing sentence stops the build |
| `frontend/src/index.css` | Colours and all movement |
| `frontend/src/content/team.ts` | **Team names and roles. Fill in the roles here** |
| `frontend/public/brand` | Official logo, symbol, app icons and the opening film |
| `backend/app` | FastAPI server |
| `backend/migrations` | Database schema and access rules |
| `robot-agent` | Python program for the Raspberry Pi: SOS button, sensors, relays |
| `model` | Editable Blender files and the scripts that made the pictures, film and web model |
| `docs` | [Architecture and database](docs/architecture.md), [API](docs/api.md), [Deployment](docs/deployment.md), [Credits](docs/credits.md) |

## Logo, colours and movement

`frontend/public/brand/logo.svg` and `symbol.svg` are the official logo as curves, matched to the 3D artwork.

**Colours** are set once, at the top of `frontend/src/index.css`. They come from a Paithani, the silk sari of Maharashtra: aubergine body, peacock-green border, gold edge. Each has one job:

| Colour | Job |
|---|---|
| Peacock green | Go: main buttons, answering, "taken", "connected" |
| Aubergine | MITRAM itself: headings, wall bands, the chosen menu item |
| Coral | Needs attention: alerts, help, ending, deleting. Nowhere else |
| Gold | Shapes only: the ball, lines, markers. Never text |

**The opening** is drawn in the browser from the logo curves (`frontend/src/components/Intro.tsx`, timings in `index.css`), so it is sharp on every screen and downloads nothing. It tells the same story as the logo film and lasts about four seconds.

- It plays once per browser session, only when someone opens the home page. "Skip intro", Escape or scrolling ends it at once.
- To watch it again, delete the cookie `mitram_intro` or open a private window.
- To play a film instead, run `npm run intro -- "path/to/final.mp4"`. The setting is in `frontend/src/content/intro.ts`; set it back to `false` for the drawn opening. The film may have any length and size: if it ends on the complete logo on a pale background, the logo flies from there into the page header.

**Movement** is CSS on `transform` and `opacity` only, which the browser runs apart from the page's own work. Please keep it that way: animating widths, heights or grid columns makes the page stutter. Scroll effects use CSS scroll timelines; a browser without them shows the finished picture. People who prefer reduced motion see no movement.

**The 3D model:** after a new export from Blender, run `node scripts/crease-model.mjs` once. It fixes the edges of the head in the file.

## What works and what does not yet

**Works in software, tested in Chromium:** accounts and password reset, shared access with three roles, medicine schedules and reminders (also offline), video and voice calls in both directions, camera viewing with the parent's permission, text and voice messages, help requests, location and activity with consent, data export and deletion, three languages.

**Simulated, and marked so everywhere:** falls, temperature, unusual activity, and lights or locks without a relay.

**Needs hardware that was not available:** the Raspberry Pi agent has been tested against the server, but its GPIO and sensor code has never run on a physical robot. Moving around the house is future work.

**Needs an external service:** email (SMTP), calls across restrictive mobile networks (TURN) and free-text translation (LibreTranslate). Each is one setting in `.env`. Without them the app says what is missing.

**Limits to know about:** spoken reminders use the voices installed on the device, and Marathi may be read by a Hindi voice. Error messages from the server are in English. Alerts reach an open Care Connect page, plus email if it is configured; there are no SMS or push notifications.

## Before real families use it

Add the missing roles and the contact person in the privacy notice (`privacy.s` in the three locale files), run it on https with your own TURN and mail server, turn simulation off, have the privacy notice reviewed, and test with older people under suitable ethical approval.
