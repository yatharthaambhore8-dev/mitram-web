# API

Interactive documentation runs at `/api/docs` (http://localhost:5173/api/docs during development). The machine-readable description is [openapi.json](openapi.json). Both come from the code.

**Caregivers** sign in with `POST /api/auth/login`, which sets an httpOnly session cookie. Every request that changes something also needs the header `X-Requested-With: mitram`.  
**Robots** pair once with an 8-character code and then send `Authorization: Bearer <device token>`.  
**Roles:** a viewer can read, a caregiver can also change and call, an owner can also manage people, retention and deletion. Someone without a link to a profile gets 404, so the API does not reveal that it exists.  
**Errors** are JSON: `{"detail": "readable message"}`. 401 not signed in, 403 not allowed, 404 not found, 409 conflict, 422 invalid input, 429 too many attempts.

## Authentication

| Method | Path | What it does |
|---|---|---|
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/logout` | Logout |
| GET | `/api/auth/me` | Me |
| PATCH | `/api/auth/me` | Update Me |
| PATCH | `/api/auth/me/preferences` | Update Prefs |
| POST | `/api/auth/change-password` | Change Password |
| POST | `/api/auth/forgot-password` | Forgot |
| POST | `/api/auth/reset-password` | Reset |

## Elderly profiles

| Method | Path | What it does |
|---|---|---|
| GET | `/api/elders` | My Elders |
| POST | `/api/elders` | Create Elder |
| POST | `/api/elders/accept-invite` | Accept Invite |
| GET | `/api/elders/{elder_id}/overview` | Overview |
| PATCH | `/api/elders/{elder_id}` | Update Elder |
| DELETE | `/api/elders/{elder_id}` | Delete Elder. Erases the profile and every record that belongs to it. |
| POST | `/api/elders/{elder_id}/consent/{kind}/withdraw` | Withdraw |
| POST | `/api/elders/{elder_id}/consent/{kind}/request` | Ask. Only the elder can say yes, on the robot's own screen. |
| GET | `/api/elders/{elder_id}/caregivers` | Caregivers |
| POST | `/api/elders/{elder_id}/invitations` | Invite |
| DELETE | `/api/elders/{elder_id}/invitations/{invite_id}` | Cancel Invite |
| DELETE | `/api/elders/{elder_id}/caregivers/{user_id}` | Revoke |
| GET | `/api/elders/{elder_id}/contacts` | Contacts |
| POST | `/api/elders/{elder_id}/contacts` | Add Contact |
| DELETE | `/api/elders/{elder_id}/contacts/{cid}` | Del Contact |
| GET | `/api/elders/{elder_id}/audit` | Audit Trail |
| GET | `/api/elders/{elder_id}/export` | Export |

## Care

| Method | Path | What it does |
|---|---|---|
| GET | `/api/elders/{elder_id}/medicines` | Medicines |
| POST | `/api/elders/{elder_id}/medicines` | Add Medicine |
| PUT | `/api/elders/{elder_id}/medicines/{mid}` | Edit Medicine |
| DELETE | `/api/elders/{elder_id}/medicines/{mid}` | Delete Medicine. Stops the medicine. Past records are kept until the retention period ends. |
| GET | `/api/elders/{elder_id}/medicine-logs` | Logs |
| PATCH | `/api/elders/{elder_id}/medicine-logs/{lid}` | Mark |
| GET | `/api/elders/{elder_id}/alerts` | Alerts |
| POST | `/api/elders/{elder_id}/alerts/{aid}/acknowledge` | Acknowledge |
| GET | `/api/elders/{elder_id}/messages` | Messages |
| POST | `/api/elders/{elder_id}/messages` | Send |
| POST | `/api/elders/{elder_id}/messages/voice` | Send Voice |
| GET | `/api/elders/{elder_id}/messages/{mid}/audio` | Audio File |
| POST | `/api/elders/{elder_id}/translate` | Translate |
| GET | `/api/elders/{elder_id}/activity` | Activity |
| POST | `/api/elders/{elder_id}/activity` | Add Activity |
| GET | `/api/elders/{elder_id}/location` | Location |
| POST | `/api/elders/{elder_id}/location/refresh` | Refresh Location |
| GET | `/api/elders/{elder_id}/telemetry` | Telemetry |
| GET | `/api/elders/{elder_id}/devices` | Devices |
| POST | `/api/elders/{elder_id}/devices` | Add Device |
| POST | `/api/elders/{elder_id}/devices/{did}/switch` | Switch. Simulated devices change at once. Real ones stay 'pending' until the robot confirms the relay moved. |
| DELETE | `/api/elders/{elder_id}/devices/{did}` | Del Device |

## Robot management

| Method | Path | What it does |
|---|---|---|
| GET | `/api/elders/{elder_id}/robots` | List Robots |
| POST | `/api/elders/{elder_id}/robots` | Register Robot |
| POST | `/api/elders/{elder_id}/robots/{rid}/pairing-code` | Renew Code |
| DELETE | `/api/elders/{elder_id}/robots/{rid}` | Remove Robot |
| GET | `/api/elders/{elder_id}/calls` | Calls |
| POST | `/api/elders/{elder_id}/calls` | Start Call |
| POST | `/api/elders/{elder_id}/calls/{cid}/accept` | Caregiver Accept |
| POST | `/api/elders/{elder_id}/calls/{cid}/end` | Caregiver End |
| POST | `/api/elders/{elder_id}/simulate` | Simulate. Creates records marked source='simulated', to demonstrate features that need hardware. |

## Robot device API (bearer token)

| Method | Path | What it does |
|---|---|---|
| POST | `/api/robot/pair` | Pair |
| GET | `/api/robot/state` | State. Everything the screen needs. The robot keeps a local copy, so reminders still ring when the internet drops. |
| POST | `/api/robot/medicine` | Med Ack. Accepts late answers too: a tap made offline is sent with its original time after reconnecting. |
| POST | `/api/robot/telemetry` | Post Telemetry |
| POST | `/api/robot/alert` | Robot Alert |
| POST | `/api/robot/activity` | Robot Activity |
| POST | `/api/robot/location` | Robot Location |
| POST | `/api/robot/consent` | Consent |
| POST | `/api/robot/messages` | Reply |
| POST | `/api/robot/messages/{mid}/{what}` | Receipt |
| GET | `/api/robot/messages/{mid}/audio` | Robot Audio |
| POST | `/api/robot/calls` | Robot Call |
| POST | `/api/robot/calls/{cid}/{action}` | Robot Call Action |
| POST | `/api/robot/devices/{did}/ack` | Device Ack |

## System

| Method | Path | What it does |
|---|---|---|
| GET | `/api/health` | Health |
| GET | `/api/config` | Public Config |

## Live events: `/api/ws`

One WebSocket for both sides. The first message is `{"type":"auth"}` for caregivers (the cookie identifies them) or `{"type":"auth","token":"..."}` for robots. The server answers `{"event":"ready"}`. Send `{"type":"ping"}` every 25 seconds.

Events look like `{"event":"alert.created","elder_id":"...","data":{...}}`.

| Event | Goes to | Meaning |
|---|---|---|
| `robot.status`, `telemetry`, `location.updated`, `activity.created`, `alert.created`, `alert.acknowledged`, `device.updated` | caregivers | Something changed at home |
| `message.created`, `message.updated` | both | New message, or it was delivered or heard |
| `medicine.schedule`, `medicine.due`, `medicine.updated`, `elder.updated` | both | The robot reloads its local copy |
| `access.changed` | one caregiver | Their access was added or removed |
| `consent.request`, `location.request`, `device.command` | robot | A question for the parent, a position request, a relay to switch |
| `call.incoming`, `call.accepted`, `call.ended` | both | Call state |
| `call.signal` | the two people in the call | WebRTC offer, answer and network routes. Send `{"type":"signal","call_id":"...","payload":{...}}` |

Close codes: 4401 not signed in or pairing removed, 4403 origin not allowed, 4400 no valid first message.
