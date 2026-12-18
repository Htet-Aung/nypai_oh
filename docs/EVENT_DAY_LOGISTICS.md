# Event day logistics

This checklist tracks the organizer values required before printing volunteer join cards and opening a live Discovery Quest session. Replace each `TBD` entry once the SIT Open House 2027 organizer confirms the final value.

## Confirmation checklist

| Setting | Source | Current value | Confirmed |
| :--- | :--- | :--- | :--- |
| `returnRoomLocation` | Admin session config | TBD | No |
| `returnByAt` | Admin session config | TBD | No |
| `walkBackBufferMinutes` | Admin session config | TBD | No |
| `playerDurationMinutes` | Admin session config | TBD | No |
| `joinCode` | Active session in `/admin` | TBD | No |
| `NEXT_PUBLIC_APP_URL` | Deployment environment | TBD | No |
| `paperSize` | Print layout | A4, 4 cards per sheet | Yes |

## Print volunteer join cards

Use `/admin/cards` to print cards for outside volunteers after the session is created.

1. Sign in to the admin console at `/admin/login` with the admin password.
2. Open **Join Cards** in the top navigation bar or go to `/admin/cards`.
3. Select the target session from **Session**. The page selects the active session by default.
4. Select **4 cards (1 A4 sheet)** or **8 cards (2 A4 sheets)** in **Card Count**.
5. If the deployed domain differs from `NEXT_PUBLIC_APP_URL`, enter the public origin in **Public App URL Override**. The browser stores this value under `dq_projector_public_url`.
6. Click **Print A4 Cards**.
7. In the browser print dialog, set paper size to **A4**, orientation to **Portrait**, and scale to **100%**.
8. Print the sheets and cut along the dashed guide lines.
