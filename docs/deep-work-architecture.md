# Deep Work architecture

The parts added so far: weekly slot signup (step 1), the session room with its AI host and screen share (step 2), and the 30-minute screen checks (step 3). Slack notifications (step 4) are workflow 7. The image below doesn't show the screen check routes yet; the Mermaid diagram does.

![Deep Work system diagram](deep-work-architecture.svg)

## Diagram (Mermaid)

```mermaid
flowchart LR
  subgraph Browser
    Account["Account page<br/>DeepWorkScheduler: pick 2 slots"]
    Card["Overview tab<br/>DeepWorkCard: next session, Join"]
    Room["Session room<br/>/deep-work/[sessionId]<br/>screen preview + AI chat"]
  end

  subgraph API["Next.js API routes (app/api/deep-work)"]
    Schedule["GET/PUT /schedule"]
    Join["POST /sessions/join"]
    Get["GET /sessions/[id]"]
    Token["POST /sessions/[id]/token<br/>signs a LiveKit JWT locally"]
    Messages["POST /sessions/[id]/messages"]
    End["POST /sessions/[id]/end"]
    Share["POST /sessions/[id]/screen-share<br/>started, stopped, keep, turn_off"]
    Check["POST /sessions/[id]/screen-check<br/>contact sheet of up to 6 frames"]
  end

  subgraph Services["Data and services"]
    DB[("Postgres via Prisma<br/>DeepWorkSlotSignup<br/>DeepWorkSession<br/>DeepWorkMessage<br/>DeepWorkScreenCheck")]
    Claude["Claude API<br/>ai-host.ts"]
    LiveKit["LiveKit Cloud<br/>room dw-[sessionId]"]
  end

  Account --> Schedule
  Card --> Schedule
  Card --> Join
  Room --> Get
  Room --> Token
  Room --> Messages
  Room --> End
  Room --> Share
  Room --> Check

  Schedule --> DB
  Join --> DB
  Get --> DB
  Messages --> DB
  End --> DB
  Share --> DB
  Check -- "verdict only (DeepWorkScreenCheck)" --> DB
  Check -- "contact sheet + plan (vision)" --> Claude
  Messages -- "reply, plan, summary (JSON)" --> Claude
  Room -- "screen share (WebRTC) with the token" --> LiveKit
```

## Key workflows

Each walkthrough follows the diagram from left to right. **Browser** boxes are blue, **API route** boxes are teal, and **Data and services** boxes are purple (Postgres), amber (Claude) and pink (LiveKit).

### 1. Picking weekly slots

*Diagram: Account page → `GET/PUT /schedule` → Postgres (`DeepWorkSlotSignup`)*

1. The student opens **Account page** (`/account#deep-work`). `DeepWorkScheduler` (`components/deep-work-scheduler.tsx`) calls `GET /api/deep-work/schedule` to load their current picks.
2. The route (`app/api/deep-work/schedule/route.ts`) reads the student's `DeepWorkSlotSignup` rows from Postgres. It returns them in weekly order, along with the next upcoming session. That calculation, `nextDeepWorkSession` in `app/lib/deep-work/slots.ts`, handles daylight saving.
3. The student picks exactly 2 of the 6 fixed slots and clicks Save, which sends `PUT /schedule` with `{ slotKeys: ["mon-19", "thu-18"] }`.
4. The route checks the pick (`validateSlotSelection`: exactly 2 distinct slots that exist). In one transaction it deletes the old rows and inserts the new ones. Picks repeat every week until the student changes them.

The slot list itself lives in code, not in Postgres, so adding or moving a slot is a one-line edit to `DEEP_WORK_SLOTS`.

### 2. Seeing the next session and joining

*Diagram: Overview tab → `GET/PUT /schedule`; Overview tab → `POST /sessions/join` → Postgres (`DeepWorkSession`, `DeepWorkMessage`)*

1. **Overview tab** renders `DeepWorkCard` (`components/deep-work-card.tsx`), which calls `GET /schedule`, the same route as workflow 1. It shows the student's slots and next session, or the amber "pick your sessions" prompt if they have none.
2. Every 30 seconds the card checks `canJoinNow`: whether the time is between `joinOpensIso` (10 minutes before the start) and the session's end. Once it is, the button changes from "Change sessions" to **Join session**.
3. Clicking Join sends `POST /api/deep-work/sessions/join`. The route (`app/api/deep-work/sessions/join/route.ts`) recomputes the open session from the student's slots, so the server never trusts the browser's clock. Outside a window it answers 409.
4. It looks up the `DeepWorkSession` row for this student and this occurrence, which is unique on `userId` and `scheduledStart`:
   - **No row yet:** it creates one with status `ACTIVE`, a LiveKit room name `dw-<sessionId>`, and the host's opening `DeepWorkMessage`.
   - **A row exists** (a refresh or a second tab): it reuses it, so a student has one session per slot per week.
5. The route returns `{ sessionId }`, and the browser navigates to **Session room** (`/deep-work/<sessionId>`).

With `DEEP_WORK_PRACTICE_MODE=true` (production included, so every student sees it while it's on), the card also offers "Start practice session". It sends `POST /join` with `{ practice: true }`, which creates a 2-hour session starting now. Opening the dashboard with `?practice_mode=true` shows the button for that visit only, without the env var (the card sends `practiceViaUrl: true`, which `/join` accepts). Anyone who knows the parameter can start a practice session; practice sessions are left out of instructor stats. Practice sessions use a 2-minute screen check (`PRACTICE_SCREEN_CHECK_MINUTES`) and a 1-minute share reminder (`PRACTICE_SHARE_REMINDER_MINUTES`), in production too, whatever the env vars say. `?screen_check_minutes=` (1 to 60) and `?share_reminder_minutes=` (0.5 to 30) on the dashboard URL override them, and `?duration_minutes=` (6 to 120, default 120) sets the practice session's length, so wrap-up and step 4 come 5 minutes before that end; they're saved on the new practice session (`practiceScreenCheckMinutes`, `practiceShareReminderMinutes`) so the page, the server and Slack all use the same timings.

### 3. Planning, working and chatting with the AI host

*Diagram: Session room → `GET /sessions/[id]`, `POST /sessions/[id]/messages` → Claude API, and → Postgres*

1. **Session room** (`components/deep-work-room.tsx`) loads the session and its chat through `GET /api/deep-work/sessions/[id]`. Every session route first checks that the session belongs to the signed-in student (`findOwnSession` in `app/lib/deep-work/session-store.ts`), and refuses the instructor `?userId=` parameter.
2. The student types a message, which sends `POST /sessions/[id]/messages`. The route (`app/api/deep-work/sessions/[id]/messages/route.ts`) saves the message as a `STUDENT` row, then reads the whole chat back from Postgres.
3. It works out the session's **phase** from the row (`sessionPhase` in `app/lib/deep-work/sessions.ts`):
   - **planning:** `ACTIVE` with no plan yet;
   - **working:** `ACTIVE` with a plan;
   - **summary:** `WRAPPING_UP`;
   - **done:** `COMPLETED`.
4. It makes **one Claude API call** (`runHostTurn` in `app/lib/deep-work/ai-host.ts`). The request has a fixed system prompt, the full chat, and a system note at the end with the phase rules, the student's name, the time left and the saved plan. Claude must answer in JSON: `{ reply, plan, summary }`.
   - **planning:** if the student gave a concrete plan, Claude returns it in `plan`. If not, Claude asks one clarifying question.
   - **working:** Claude answers briefly and fills `plan` only if the student changes it.
5. The route saves the reply as an `AI` message, saves the plan to `DeepWorkSession.plan` if one was captured, and returns the updated session and chat. The page pins the plan at the top of the chat.

If the Claude call fails, the student's message stays saved, and the route answers 502 so the page can show an error. If Claude declines a message, the server-side fallback retries it on another model. Anything still unusable gets a safe fallback reply.

No AI process sits in the LiveKit room. The host is stateless: each turn is rebuilt from the database.

### 4. Sharing the screen

*Diagram: Session room → `POST /sessions/[id]/token`; Session room → LiveKit Cloud (the arrow along the bottom)*

1. The student clicks **Share screen**, which sends `POST /sessions/[id]/token`.
2. The route (`app/api/deep-work/sessions/[id]/token/route.ts`) checks that the session is the student's and hasn't ended. It then signs a LiveKit access token on our server (`createRoomToken` in `app/lib/deep-work/livekit.ts`), using `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`. This makes no network call to LiveKit. The token:
   - lets the student into room `dw-<sessionId>` only;
   - lets them publish **only a screen share** (no camera or mic);
   - expires 30 minutes after the session's scheduled end.
3. The browser uses `livekit-client` to connect to **LiveKit Cloud** with that token, and publishes the screen over WebRTC. The video goes straight from the browser to LiveKit, never through our server, and nothing is recorded. The page shows a local preview.
4. If the student cancels the picker or uses the browser's own "Stop sharing" bar, the page leaves the room. Without the `LIVEKIT_*` env vars the token route answers 503 and the room runs chat-only.

Workflow 6 explains how screen checks use frames from this track.

### 5. Ending a session and capturing the summary

*Diagram: Session room → `POST /sessions/[id]/end` → Postgres; then Session room → `POST /sessions/[id]/messages` → Claude API → Postgres*

1. A session starts to end in one of two ways:
   - the student clicks **End session**;
   - the page's timer reaches the scheduled end and calls the same route on its own.

   Either way the page sends `POST /sessions/[id]/end`, and when the session switches to wrap-up the page plays a short trumpet fanfare (`playEndFanfare`). Any click on the page unlocks sound beforehand.
2. The route (`app/api/deep-work/sessions/[id]/end/route.ts`) switches the session from `ACTIVE` to `WRAPPING_UP` and sets `wrapUpAt`. It uses a conditional update, so if two tabs press End only one of them posts the host's wrap-up question. That question (`wrapUpMessage`) quotes the saved plan and asks what got done.
3. The student answers in the chat, which goes through `POST /messages` exactly as in workflow 3, now in the **summary** phase. When Claude returns a `summary`, the route saves it and marks the session `COMPLETED` with `endedAt`.
4. The page shows the summary under the plan, disconnects any screen share, and closes the chat with a "Back to dashboard" link. Later messages to the session get a 409.

A session nobody wraps up stays `WRAPPING_UP`. Step 4 (the Slack bot) will nudge students who haven't sent a summary.

### 6. Screen checks every 30 minutes

*Diagram (Mermaid): Session room → `POST /sessions/[id]/screen-share` → Postgres; Session room → `POST /sessions/[id]/screen-check` → Claude API, and the verdict → Postgres*

1. When the screen share starts, the room page sends `POST /screen-share` with `{ action: "started" }`. The route (`app/api/deep-work/sessions/[id]/screen-share/route.ts`) sets `screenShareOn` and schedules `nextScreenCheckAt` 30 minutes out:
   - **A check is already scheduled** (for example after a page refresh): it keeps that time, so a refresh can't skip a check.
   - **That check is overdue:** it moves it one frame interval out, so the browser can collect frames first.
2. While sharing, the page (`components/deep-work-room.tsx`) keeps one small frame every 5 minutes from its own screen-share track (`captureFrame` in `components/deep-work-screen-frames.ts`). It uses `ImageCapture`, which keeps working while the tab is in the background, and falls back to the preview video in other browsers. It keeps at most 6 frames, **in memory only**.
3. Once `nextScreenCheckAt` has passed, the page tiles the frames into one labelled contact sheet (`buildContactSheet`, a 3x2 grid of 640x360 frames, about 300 KB as JPEG). It sends the sheet with the frame times to `POST /screen-check`, then drops the frames.
4. The route (`app/api/deep-work/sessions/[id]/screen-check/route.ts`) checks that the session is `ACTIVE`, sharing is on, and the check is due. It then **claims** the check by moving `nextScreenCheckAt` 30 minutes ahead in a conditional update, so two tabs can't both run it. Without a saved plan it stops here, because there is nothing to compare against.
5. One Claude vision call (`runScreenCheck` in `app/lib/deep-work/screen-checks.ts`) sees the contact sheet and the plan. It judges **relevance and progress over time**: the same file unchanged across the frames counts as stalled, even if it's relevant. It answers `{ on_track, note, message }`.
6. The route stores **only** a `DeepWorkScreenCheck` row (`checkedAt`, `onTrack`, a one-line `note`, `frameCount`). The image is never written to the database or logs. On the first check, the 30-minute mark, it also saves the verdict on the session as `firstCheckOnTrack`. It then posts the AI's chat message and sets `pendingShareChoice`, so the page shows two buttons: keep sharing for another 30 minutes, or turn screen sharing off.
   - **On track:** the message says what looks good and asks whether to keep tracking or turn sharing off.
   - **Drifted:** the message tells them they seem to have drifted from their plan, and the page plays an alarm of two bursts of beeps (`playDriftAlarm`). It offers to keep sharing for another 30 minutes to help them refocus, which is optional.
7. Checks stop when the session wraps up. `/end` also clears any pending choice.

**Required sharing.** With LiveKit set up, screen sharing is required for the first 30 minutes: while a session is `ACTIVE` and its first screen check hasn't happened (`firstCheckOnTrack` is null; `screenShareRequired` in `app/lib/deep-work/sessions.ts`). After that check, on track or not, sharing is the student's choice.
- **Stopping early:** stopping during the first 30 minutes (before the first check) sets `screenShareStoppedAt` and, the first time, `stoppedSharingEarlyAt`. Two minutes later the page beeps and a Slack `SHARE_STOPPED` nudge goes out, unless they reshare first (resharing clears `screenShareStoppedAt` and cancels the nudge). Each new early stop beeps and nudges again. Instructors see a **Stopped sharing early** badge on the session. The 30-minute check runs only while sharing, so it waits until they reshare.
- **No chat lock:** sharing never locks the AI chat (Utsab's decision, December 2026). The room's step 3 asks for it instead, with the reminder below.
- **Always allowed:** End session and the summary step never need sharing.
- **Closing the page:** the page sends a `stopped` beacon so the server knows sharing ended.
- **Reminder chime:** if they still haven't shared 5 minutes after saving their plan (`planSavedAt`), the page plays the beeping alarm once (`shareReminderDelayMs`). `DEEP_WORK_SHARE_REMINDER_MINUTES` shortens this, and the matching Slack reminder, for local testing.


For local testing, `DEEP_WORK_SCREEN_CHECK_MINUTES=3` (ignored in production) shortens the interval, and frames come every interval ÷ 6.

### 7. Slack notifications

*Code: `app/lib/deep-work/slack.ts` (Slack Web API client), `app/lib/deep-work/notifications.ts` (what to send and when), `app/api/cron/deep-work-reminders/route.ts` (daily cron)*

Students are matched to Slack by email (`users.lookupByEmail`) the first time we message them, and their Slack member id is saved on `User.slackUserId`. The email used is `User.slackEmail` if they set one on the Account page ("Slack reminders", `GET/PUT /api/deep-work/slack`), otherwise their sign-in email. Changing it clears the old match and looks them up again right away. Instructors (not read-only ones) can also set it from the Users tab: click "Set Slack email" under the student's name (`PUT /api/instructor/students/slack-email`). Both paths share `saveSlackEmail` in `app/lib/deep-work/slack-settings.ts`. Students who aren't in the workspace are skipped. Messages go to the bot's DM with each student.

The app doesn't poll every minute. Future messages are queued in Slack with `chat.scheduleMessage`, and each queued message is recorded as a `DeepWorkSlackMessage` row (Slack's scheduled id, channel, `postAt`) so it can be cancelled with `chat.deleteScheduledMessage`. A unique key on (`userId`, `kind`, `occurrenceStart`) means re-runs never queue a message twice.

| Message | When | Queued by | Cancelled when |
|---|---|---|---|
| **Pre-session reminder** (`PRE_SESSION`) | 30 minutes before each slot | The daily cron (`/api/cron/deep-work-reminders`, 15:00 UTC) for sessions in the next 36 hours, and `PUT /schedule` when slots change | The student drops that slot |
| **Not joined yet** (`NO_SHOW`) | 5 minutes after each slot starts | Queued together with the pre-session reminder | They join the session (`POST /sessions/join`), or drop that slot |
| **Stopped sharing** (`SHARE_STOPPED`) | 2 minutes after they stop sharing during the first 30 minutes | `POST /screen-share` with `stopped` | Screen sharing starts again |
| **Share reminder** (`SHARE_REMINDER`) | 5 minutes after the first plan is saved, if not sharing | `POST /messages` via `onPlanSaved` (only when LiveKit is set up) | Screen sharing starts (`POST /screen-share` with `started`) |
| **Drift nudge** | Right away, when the 30-minute check finds them off their plan | `POST /screen-check` (first check only) | n/a, sent immediately |
| **Summary nudge** (`SUMMARY_NUDGE`) | 5 minutes after the session's scheduled end | `POST /sessions/join` | The summary is saved (`POST /messages` in the summary phase) |
| **Summary DM** | When the summary is saved | `POST /messages` | n/a, sent immediately |

All Slack calls are best-effort: errors are logged and never fail the request. Without `SLACK_BOT_TOKEN` they're skipped entirely. `GET /api/cron/deep-work-reminders?dryRun=true` (with the cron secret) lists what would be queued.

### 8. Absences

*Code: `app/api/cron/deep-work-absences/route.ts`, `app/lib/deep-work/absences.ts`, `buildDeepWorkAbsenceEmail` in `app/lib/email.ts`*

Once a day, at night, a cron checks each signup's occurrences that ended in the last 30 hours (`recentlyEndedOccurrences`). If the student never joined, meaning there's no `DeepWorkSession` for that start, it logs a `DeepWorkAbsence` row once and emails the student. The email says an absence was logged and has a **Reschedule Deep Work** button linking to `/account#deep-work`.

- **Schedule:** once a day at 05:10 UTC: 9:10 PM Pacific in standard time, 10:10 PM in daylight time (Utsab, December 2026), after the day's last slot ends (Monday 7-9 PM). Each run checks the last 30 hours, so it covers the whole day and catches up after a late run. The absence email for an afternoon session arrives that night.
- **What doesn't count:** a slot picked after its session already started isn't an absence. Joining late, any time before the end, isn't one either.
- **Testing:** `GET /api/cron/deep-work-absences?dryRun=true`, sent with the cron secret, lists who would be logged without sending anything.

### 9. Instructor view

*Code: `app/instructor/dashboard/components/DeepWorkPanel.tsx`, `app/api/instructor/students/[userId]/deep-work/route.ts`, `app/lib/deep-work/instructor-view.ts`*

Each student card in the instructor **Users** tab has a **Deep Work** button. It expands a panel with the student's standing slots, counts (attended, absences, on track at the 30-minute check out of sessions checked), and a newest-first list of sessions and absences. Each session shows whether the student shared their screen (and how many minutes after joining, from `screenShareStartedAt`), its plan, summary and the `firstCheckOnTrack` result; each absence notes if its email didn't go out. Sessions joined more than 10 minutes after the start (`DEEP_WORK_LATE_GRACE_MINUTES`) show as **Late** and are counted separately, though they still count as attended. Sessions where the student clicked End session more than 2 minutes before the automatic wrap-up at end minus 5 (`DEEP_WORK_EARLY_END_GRACE_MINUTES`, measured from `wrapUpAt`) show an **Ended early** badge with the minutes before the scheduled end and the time they ended, and are counted as "Ended early". Practice sessions are listed but left out of the counts.

### 10. Monthly notes and action items (AI memory)

*Code: `app/lib/deep-work/mentoring-notes.ts`, `app/lib/deep-work/action-items.ts`, `app/api/instructor/students/[userId]/mentoring-notes/route.ts`, `app/instructor/dashboard/components/MentoringNotesPanel.tsx`*

1. **Linking the notes.** In the instructor Deep Work panel, the instructor pastes the student's monthly 1:1 notes Google Doc link (`User.mentoringNotesUrl`). The doc must be shared "Anyone with the link can view": the server downloads Google's plain-text export (`/export?format=txt`), so no Google sign-in is involved. A doc that isn't link-viewable shows an error in the panel.
2. **Reading it.** `splitNotesEntries` splits the doc at lines that hold only a date ("Nov 17", "Nov 5, 2026", "11/17/2026"; a date with no year is the latest one not in the future). Only the **two newest entries** are used; older entries never leave `mentoring-notes.ts`.
3. **Extracting action items.** `syncMentoringNotes` hashes the two entries. When the hash changed (or the link changed, which clears it), one Claude call turns them into `MonthlyActionItem` rows: concrete student tasks only, no mentor TODOs or general feedback. The call gets the current items so unchanged tasks keep their id and attempt, and the plans and summaries of the last 60 days of sessions, so tasks already worked on are marked attempted. Items no longer in the two entries are set `active = false`, not deleted. The notes text itself is never stored. Sync runs when the link is saved, on **Refresh**, and after a join response (Next `after()`) when the last read is over 6 hours old.
4. **Opener.** When the session row is created, the opening message (a template, no Claude call) lists the items already attempted with a short celebration and links the notes doc so the student can reread it before planning. The chat makes links clickable.
5. **Plan check.** During planning, the host's system note lists open and already-attempted items by id. If the student's plan works on none of the open items, the host still saves their proposed plan (and `planSavedAt`), then suggests one or two notes items as "• " bullet lines and asks whether to switch or keep it, once per session (`DeepWorkSession.planNudgedAt`). Ignoring the nudge leaves their plan saved; picking an item later overwrites `plan`.
6. **Marking attempts.** The host's JSON answer includes `action_item_ids` (items the saved plan or summary works on; unknown ids are dropped) and `suggested_items`. The route saves `DeepWorkSession.planActionItemIds` and marks those items attempted (`attemptedAt`, `attemptedSessionId`, `attemptedNote`), never overwriting an earlier attempt.
7. **Instructor checklist.** The panel lists the active items with a green check for attempted (and when and how) or an empty circle. Students never see the list itself.

### 11. Partner pods (pairs)

*Code: `app/lib/deep-work/pod-rules.ts` (the rules), `app/lib/deep-work/pods.ts` (applies them), `app/api/deep-work/sessions/[id]/pod/route.ts`, `components/deep-work-partner.tsx`*

Students in the same slot occurrence are paired at random and work side by side in one LiveKit room per pod (`DeepWorkPod`, room `dwp-<podId>`). A pod is a pair, or a trio for the odd one out. Members are the sessions whose `podId` points at the pod. The AI host chat stays private to each student.

1. **Before the start.** Joining opens 10 minutes early. Those students have no pod yet; the room page shows "You'll be paired when the session starts".
2. **The start shuffle.** The room page calls `GET /sessions/[id]/pod` every 20 seconds, and the route calls `ensurePod` first. The first call at or after the start shuffles every `ACTIVE` session of that occurrence that has no pod into pairs, with the odd one out added to the last pair (`splitIntoPods`), and writes a `DeepWorkPairingRound` row so it runs once. Pairing runs in a transaction holding a Postgres advisory lock per occurrence, so two students can't take the same partner. No cron is involved.
3. **Late joiners.** `POST /sessions/join` also calls `ensurePod`. A student joining after the start is put with a random student waiting alone. With nobody waiting, they get a pod of their own and wait.
4. **Odd one out.** From 10 minutes after the start (`POD_TRIO_MERGE_MINUTES`, the same mark as Late), a student still alone is moved into a random pair whose members are both still in their session, and their empty pod is deleted. After that mark a late joiner joins someone alone, else a random pair; only when every pod is a trio do they wait in a new pod.
5. **A partner leaves.** The student who is left stays in the pod alone. A pod that ever had two members is never "waiting", so nobody else is matched with them.
6. **Practice sessions** pair with another practice session started in the last 2 hours, right away.

**In the browser** (`components/deep-work-room.tsx`): once paired, the page stays connected to the pod's room for the whole session, sharing or not; before that it joins the session's own room `dw-<sessionId>` only while sharing, as before. The token route signs a token for whichever room the session is in now. The screen is captured with `createLocalScreenTracks`, outside any room, so when the student is paired or moved into a trio the page unpublishes the track, connects to the new room and publishes the same track without asking again. The capture asks for 1080p at 5 fps (`app/lib/deep-work/screen-capture.ts`; LiveKit's default is 30 fps). Chrome on macOS can fail to start an "Entire screen" capture with `NotReadableError: Timeout starting video source` while windows work, so after such a failure the page shows a plain-language message (try again, pick a window, or check the Mac's Screen Recording permission) and the next try asks for no size or frame rate at all. The share is published with a 360p, 3 fps simulcast layer. The partner's screen shows as a small tile, and the room uses adaptive streaming, so LiveKit sends that small layer until the student clicks the tile to enlarge it.

**Notice.** The first time pods are on, the room page shows a notice that the partner sees your screen while you share. "Got it" sends `POST /sessions/[id]/pod` with `{ noticeSeen: true }`, which sets `User.podNoticeSeenAt`.

Rules that don't change: sharing is still required for the first 30 minutes, which now also means the partner sees the screen. Screen checks still use frames from the student's own local track. Late, absences and Slack are still per student. Without the `LIVEKIT_*` env vars there are no pods.

### 12. Pod chat and reports

*Code: `app/lib/deep-work/pod-chat.ts`, `app/lib/deep-work/pod-chat-shared.ts`, `app/api/deep-work/sessions/[id]/pod/messages/route.ts`, `app/api/deep-work/sessions/[id]/pod/report/route.ts`, `app/api/instructor/pod-messages/[messageId]/route.ts`, `components/deep-work-pod-chat.tsx`*

Once paired, the chat panel has two tabs: **AI host** (the private chat, unchanged) and **Pod** (chat with the partner). The AI host never sees pod chat.

1. **Sending.** The student sends `POST /sessions/[id]/pod/messages` with `{ content }` (at most 1,000 characters). Pod chat isn't locked by the screen-share rule. The route saves a `DeepWorkPodMessage` row for the student's pod, then pushes it into the pod's LiveKit room with the server API (`RoomServiceClient.sendData`, topic `pod-chat`). Students' tokens keep `canPublishData: false`, so every message goes through the server and is saved.
2. **Receiving.** The room page listens for `pod-chat` data packets and adds the message. It also reloads `GET /sessions/[id]/pod/messages` (the last 200) on its 20-second pod check, so a missed push shows up anyway. A red dot on the Pod tab marks a partner's new message while the student is on the AI host tab.
3. **A new pod is a new chat.** When a student is moved into a trio, the Pod tab shows that pod's chat.
4. **Reports.** The flag next to a partner's name or a partner's message opens a report form with an optional reason. `POST /sessions/[id]/pod/report` checks that the reported person is in the student's pod (and wrote the message), saves a `DeepWorkReport`, and posts an alert to `DEEP_WORK_REPORTS_SLACK_CHANNEL`: a channel id, or an instructor's Slack member id (`U…`) for a DM. Without that setting, or without `SLACK_BOT_TOKEN`, the report is only saved.
5. **Removing a message.** `DELETE /api/instructor/pod-messages/[messageId]` (not read-only instructors) sets `deletedAt` and `deletedBy` and pushes a `removed` event, so partners see "Message removed by an instructor". The instructor Rooms view will call it.

The first-join notice tells students that instructors can read pod chat, and the Pod tab says so under the message box.

### 13. Pod audio

*Code: `components/deep-work-room.tsx` (mic, remote audio, hide), `components/deep-work-partner.tsx` (controls), `app/lib/deep-work/livekit.ts` (token)*

- The token now allows `MICROPHONE` as well as `SCREEN_SHARE`. Still no camera and no data publishing.
- The mic is off when a student joins. The **Unmute / Mute mic** button only shows once they're paired, and the mic is only published into a pod room, never the solo room. Turning it on asks the browser for the mic (echo cancellation, noise suppression and auto gain on). The first time, a dismissible hint suggests headphones (`localStorage` key `dw-headphone-hint-seen`).
- If the student wanted the mic on, it comes back on after a reconnect. Leaving the room or ending the session stops the mic track so the browser's mic light goes off.
- Partner audio is on by default: each remote audio track is attached to a hidden `<audio>` element. If the browser blocks autoplay, an "audio paused, click to hear them" banner calls `room.startAudio()`.
- **Mute room** sets every partner's mic volume to 0 for this student only; partners aren't told.
- A green ring on your mic button and a "Talking" label next to a partner's name come from LiveKit's active speaker events. A mic icon shows next to a partner whose mic is on.
- **Hide** (eye icon on a partner): this student stops subscribing to that partner's screen and mic, and the partner's pod chat messages show as "Hidden message from …". It's local only, remembered per session in `localStorage` (`dw-hidden-<sessionId>`), and "Show again" undoes it. Use the report flag for anything an instructor should see.

### 14. Instructor Rooms view

*Code: `app/lib/deep-work/rooms.ts`, `app/api/instructor/deep-work/rooms/route.ts`, `app/api/instructor/deep-work/test-room/route.ts` (instructor test room), `app/api/instructor/deep-work/pods/[podId]/route.ts` (chat log), `.../observe/route.ts` (drop-in token), `.../members/[userId]/route.ts` (mute, remove), `app/instructor/dashboard/components/RoomsTab.tsx`, `InstructorTestRoom.tsx`, `ObserverRoom.tsx`, `PodChatLog.tsx`*

- **Rooms tab** on the instructor dashboard (`?tab=rooms`), refreshed every 15 seconds. It lists every pod with a student still in the session. For each student it shows Not connected, Sharing / Not sharing, Mic on, Late, Session ended and Removed from pod. Live state comes from LiveKit's `listParticipants`. If LiveKit can't be reached, those badges are left off.
- **Instructor test room**: a card at the top of the Rooms tab for checking video sharing without a student session. Join opens LiveKit room `dwi-test` (`POST /api/instructor/deep-work/test-room`). The token can publish a screen share and a mic, like a student's token, and each join gets a unique `itest-<instructorId>-<nonce>` identity so the same instructor can open two tabs. Share in one tab (same 1080p / 5 fps capture as students), join again in a second tab, and confirm the remote tile shows the share. Students never get a token for this room. Occupancy on the card comes from `GET /api/instructor/deep-work/test-room`. Any instructor, including read-only ones, can join. There is no database row; LiveKit creates the room on first join.
- **Plans**: each student's session plan (from the AI host chat) shows under their name in the Rooms tab and under their screen in the drop-in view, refreshed every 15 seconds. Past sessions' plans are in the student's Deep Work panel on the Users tab.
- **Drop in** opens a watch view: every student's screen (click to enlarge), live pod chat, and an optional mic for the instructor. The token's identity starts with `instructor-` and its name is "Instructor (display name)". It can publish only `MICROPHONE` and can't send data. Students see "An instructor dropped in" on their partner card; the instructor isn't shown as a partner tile, but students hear them. Read-only instructors can drop in too.
- **Talking to students**: in the drop-in view, "Talk to the students" turns on the instructor's mic, and a message box writes to the pod chat (`POST /api/instructor/deep-work/pods/[podId]/messages`). Instructor messages are saved with `userId` set to the `instructor-<id>` identity, no `sessionId`, and `authorName` "Instructor (display name)". Students see them highlighted in the Pod tab, with no report flag, and can reply even if they're waiting alone. Students' "Mute room" doesn't silence an instructor. Any instructor can talk and write.
- **Mute** calls `mutePublishedTrack` on the student's mic. The student's page turns the mic off and says "An instructor muted your mic". They can unmute again.
- **Remove from pod** sets `DeepWorkSession.podRemovedAt` and `podRemovedBy`, keeping `podId` for the record, and removes them from the LiveKit room. Their page reloads the pod and moves them to their own room, with the message "An instructor moved you to work on your own". From then on they're never paired again that session (`ensurePod` skips them), pod chat is closed for them, and they count as gone in pairing: their partner sees "Left the session" and stays alone, the same as when a partner leaves.
- **Chat log**: the whole pod chat, including the text of removed messages (greyed, with who removed them). Instructors who can edit get a remove button. It opens from the Rooms tab, from a report, and from the "Pod chat" link on each session in a student's Deep Work panel. That panel also shows the session's partner.
- **Reports**: the 20 newest student reports, with the reported message and reason, and whether the Slack alert went out.
- Mute, remove and message removal need an instructor who can edit student data (`canInstructorMutateUserData`). Read-only instructors can watch and read.

### 15. Four-step room

*Code: `components/deep-work-steps.tsx`, `components/deep-work-room.tsx`, `sessionSteps` and `wrapUpStartsAt` in `app/lib/deep-work/sessions.ts`, `app/api/deep-work/sessions/[id]/check-in/route.ts`*

The room's right column is four stacked step cards. Each is locked (greyed, says when it opens), current (open, blue border) or done (one line with a check). `sessionSteps(session)` works out the states on both server and page.

1. **Check in with your partner.** The first 10 minutes (`CHECK_IN_MINUTES`) are for saying hi and sharing goals. Each student ticks their own box ("We checked in", or "Move on to my plan" with no partner); the partner's box isn't shown. They can tick it any time; after 10 minutes the card nudges them. `POST /sessions/[id]/check-in` sets `DeepWorkSession.checkInDoneAt`. The step is skipped (`checkInSkipped`) when LiveKit isn't set up or an instructor removed them from their pod. Until it's done, `POST /messages` answers 409 during the planning phase.
2. **Plan with your AI host.** The AI chat. Once the plan is saved the card shrinks to show just the plan, with a link to reopen the chat (to change the plan or message the host). The first saved plan sets `planSavedAt`.
3. **Share your screen.** Opens once a plan exists. The share reminder (page beeps and Slack) fires 5 minutes after `planSavedAt` if they haven't shared. Done once they've shared at least once (`screenShareStartedAt`). When a screen check asks "keep sharing or turn it off?", this card reopens with the host's message and the two buttons.
4. **Summary.** Opens 5 minutes before the end (`WRAP_UP_LEAD_MINUTES`, `wrapUpStartsAt`): the page calls `/end` then, so the trumpet fanfare and the summary question come at T-5 instead of at the end. The AI chat moves into this card, showing only messages from wrap-up on (`wrapUpAt`), and after the summary it shows the saved summary. With a partner, the card suggests asking them how their session went (optional).

Pod chat moved out of the right column into a collapsible "Pod chat" section at the bottom of the partner card. Instructors see a "Checked in with partner" badge on each session in a student's Deep Work panel.

## One-week skips and moves

Students can skip a single upcoming session, or move it to another open slot in the same Monday-to-Sunday week (Pacific), from the account page. Standing picks don't change. Each change is a `DeepWorkOverride` row keyed by the original occurrence start (`newSlotKey`/`newStart` null for a skip). `effectiveOccurrences` in `app/lib/deep-work/slots.ts` applies them, and everything that reads the schedule goes through it: joining, the Slack pre-session and no-show messages, the absence cron (a skip is still logged as an absence once the session ends, without the email; a move counts at its new time), and the instructor Deep Work panel (skips, moves, and "moved from" tags; Late is measured from the moved start). Changes close when the session starts. Changing standing picks deletes upcoming overrides of dropped slots.
