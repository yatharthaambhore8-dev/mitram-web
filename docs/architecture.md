# Architecture and database

```mermaid
flowchart LR
  F[Family member<br>phone or laptop] --> C[Care Connect<br>React]
  C -- HTTPS and WebSocket --> S[FastAPI server]
  S --> D[(PostgreSQL)]
  S -- WebSocket --> R[Robot screen<br>/device in Chromium]
  S -- WebSocket --> A[Robot agent<br>Python on the Raspberry Pi]
  A --> H[SOS button, sensors, relays]
  R --> P[Parent]
  C <-. video and voice, WebRTC .-> R
```

## Decisions

**The robot's screen is a web page.** The same page runs on the Raspberry Pi, a tablet or a laptop, so everything except the sensors can be shown without the hardware. It keeps the schedule, the contacts and unsent answers in local storage, and a service worker keeps the page itself. After a restart without internet the clock and the medicine reminders still work.

**The robot decides when a medicine is due.** The server works it out as well, to warn the family if nobody answered within 45 minutes. An answer given offline is sent later with its original time.

**Calls go directly between the two devices** where the network allows it. The server only introduces them. The caregiver's side always makes the WebRTC offer, so both never offer at once. Calls are not recorded.

**Only the parent can switch on location, activity or camera sharing.** The app can ask. The grant is accepted only from the robot's token. Either side can withdraw it.

**Access is checked twice.** Each route checks the caregiver's link to the profile. The request then runs as the restricted database role `mitram_app`, whose row-level security policies allow only linked profiles. A forgotten check in the code does not expose another family.

**Every reading says where it came from:** `device`, `simulated`, `caregiver` or `system`. The app prints it next to the value.

**One server process.** Live events and call signalling are held in memory. This is enough for a pilot. For more processes, replace `publish` in `backend/app/hub.py` with Redis or PostgreSQL LISTEN/NOTIFY.

## Security

- Passwords: argon2id. Sessions: random tokens in an httpOnly, SameSite cookie, stored only as SHA-256.
- Changes need a custom header, which other websites cannot send. The WebSocket checks the origin.
- Sign-in, reset, invitation and pairing attempts are limited.
- Removing a caregiver or a robot ends its live connection or narrows it at once.
- The built site is sent with a Content Security Policy and can use the camera and microphone only for itself.

## Database

PostgreSQL, created by the migrations in `backend/migrations`. All times are stored in UTC and shown in Indian time.

```mermaid
erDiagram
  users ||--|| caregivers : "contact details"
  users ||--|| user_preferences : has
  users ||--o{ auth_sessions : has
  users ||--o{ password_resets : has
  users ||--o{ caregiver_elder_links : "has access through"
  elderly_profiles ||--o{ caregiver_elder_links : "is shared through"
  elderly_profiles ||--o{ invitations : has
  elderly_profiles ||--o{ robots : has
  elderly_profiles ||--o{ connected_devices : has
  elderly_profiles ||--o{ medications : takes
  medications ||--o{ medication_schedules : "at these times"
  medication_schedules ||--o{ medication_logs : "each reminder"
  elderly_profiles ||--o{ alerts : has
  elderly_profiles ||--o{ messages : has
  elderly_profiles ||--o{ activity_records : has
  elderly_profiles ||--o{ location_updates : has
  elderly_profiles ||--o{ communication_sessions : has
  elderly_profiles ||--o{ emergency_contacts : has
  elderly_profiles ||--o{ audit_log : has
  robots ||--o{ device_telemetry : reports
```

Records older than the chosen retention period (90 days unless the owner changes it) are deleted every day. Deleting a profile deletes everything that belongs to it.

## Adding a language

1. Copy `frontend/src/locales/hi.ts` and `hi.app.ts` and translate them. TypeScript reports anything missing.
2. Add the robot's words and ready phrases to `frontend/src/locales/robot.ts`.
3. Add the code to `LANGS`, `LOCALE` and `load` in `frontend/src/lib/i18n.ts`.
4. Add the code to the `language` lists in `backend/app/routers`.
5. For another script, add its Noto Sans font to `index.css`.
