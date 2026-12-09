# REST and socket contract

Base: `/api/v1`. JSON success is `{success:true,data:...}`; failure is `{success:false,error:{code,message,details?}}`. Authenticated REST calls use `Authorization: Bearer <token>`. Socket connections use `io(origin, {auth:{token}})`.

List responses use `{items,page,limit,total,totalPages}`. `page` defaults to 1; `limit` defaults to 20 and is capped at 100. Lists support `search`; supported sort fields are `createdAt`, `username`, `netWpm`, `mode`, and `status`, prefixed with `-` for descending. Leaderboard defaults preserve ranked order.

## REST

| Method | Path                        | Access                                     | Input / result                                                     |
| ------ | --------------------------- | ------------------------------------------ | ------------------------------------------------------------------ |
| GET    | `/health`                   | Public                                     | Database-connected health status                                   |
| GET    | `/arena`                    | Public                                     | Connected sockets and public room count                            |
| POST   | `/auth/register`            | Public, rate limit                         | `{username,email,password}` → `{token,user}`                       |
| POST   | `/auth/login`               | Public, rate limit                         | `{email,password}` → `{token,user}`                                |
| POST   | `/auth/guest`               | Public, rate limit                         | `{username?}` → temporary `{token,user}`                           |
| GET    | `/auth/me`                  | Session                                    | Current user, role, settings                                       |
| POST   | `/auth/logout`              | Session                                    | Invalidate registered sessions, disconnect sockets                 |
| PATCH  | `/users/me/settings`        | Registered                                 | `{theme,fontSize,sound}`                                           |
| POST   | `/rooms`                    | Registered                                 | `{mode,maxPlayers}` → room snapshot with `code`                    |
| GET    | `/rooms/:code`              | Session                                    | Current private/public room snapshot                               |
| GET    | `/texts`                    | Registered                                 | Approved text metadata; optional `mode` filter; no body disclosure |
| POST   | `/texts`                    | Registered                                 | `{body,mode,difficulty,source}` → PENDING text                     |
| GET    | `/races/:id`                | Public                                     | Persisted race and participant result table                        |
| GET    | `/races/:id/replay/:userId` | Owner / admin / registered best-run viewer | `{text,keys,checksum}`                                             |
| GET    | `/users/:username/stats`    | Public                                     | `{user,stats,trend,history}`                                       |
| GET    | `/users/me/weak-keys`       | Registered                                 | Map of key → `{presses,errors}`                                    |
| GET    | `/leaderboard`              | Public                                     | List plus qualification note; `period=daily                        | weekly      | all-time`, optional `mode` |
| GET    | `/admin/metrics`            | Admin                                      | Online sockets, room snapshots, open flags, pending texts          |
| GET    | `/admin/texts`              | Admin                                      | Catalog list; optional `status`                                    |
| POST   | `/admin/texts`              | Admin                                      | Create an ACTIVE text                                              |
| PATCH  | `/admin/texts/:id`          | Admin                                      | Edit body/mode/difficulty/source/status                            |
| GET    | `/admin/flags`              | Admin                                      | Review queue and resolved flags                                    |
| PATCH  | `/admin/flags/:id`          | Admin                                      | `{status:CONFIRMED                                                 | DISMISSED}` |
| GET    | `/admin/users`              | Admin                                      | Account list                                                       |
| PATCH  | `/admin/users/:id`          | Admin                                      | `{isBanned:boolean}`; self-ban prohibited                          |

Modes are `quotes`, `code`, `hinglish`, `numbers`. Text bodies must be 80–400 printable standard keyboard characters, with newline allowed. Username: 3–20 letters, digits, underscores. Password: 8+ characters, maximum 72 UTF-8 bytes. Settings themes: `carbon`, `paper`, `midnight`; font size: 18–32.

## Socket acknowledgements

Every client-request event accepts a callback. Success is `{success:true,data}`; failure is `{success:false,error:{code,message}}`. Inputs are validated and authorization is independent of hidden UI controls.

| Direction       | Event            | Payload / meaning                                                                                                                         |
| --------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Client → server | `time:ping`      | `{t0}` → ack `{t0,serverNow}`; also emits `time:pong`                                                                                     |
| Client → server | `room:quick`     | `{mode}` → matched room snapshot                                                                                                          |
| Client → server | `room:join`      | `{code}` → room snapshot; restores accepted state for reconnect                                                                           |
| Client → server | `room:leave`     | `{}` → leave current room                                                                                                                 |
| Client → server | `room:start`     | `{}` → registered host starts waiting room                                                                                                |
| Client → server | `room:settings`  | `{mode}` → registered host changes waiting room                                                                                           |
| Client → server | `room:kick`      | `{userId}` → host removes another waiting racer                                                                                           |
| Client → server | `practice:start` | `{mode,textId?,ghost:none                                                                                                                 | personal | top}` → new one-player room   |
| Client → server | `race:keys`      | `{raceId,seq,keys:[{k,t}]}` → accepted next sequence; `k` is a character or `Backspace`, `t` is relative server-synchronized milliseconds |
| Client → server | `race:signal`    | `{type:paste                                                                                                                              | blur     | focus}` → anti-cheat evidence |
| Server → client | `room:state`     | `{code,type,hostId,mode,maxPlayers,status,startAt,raceId,players,resetAt}`; no selected text body during countdown                        |
| Server → client | `race:start`     | `{raceId,text,textId,startAt,durationMs?,ghost?}`; reconnect also includes `{restoredKeys,nextSeq}`                                                   |
| Server → client | `race:progress`  | `{serverNow,players:[{userId,pos,wpm,done,connected,place,dnf}]}` at 10 Hz                                                                |
| Server → client | `race:result`    | Own `{userId,username,place,netWpm,grossWpm,acc,timeMs,dnf,flagged,reasons,keyStats,wpmSeries}`                                           |
| Server → client | `race:results`   | `{raceId,results,resetAt}` after persistence completes                                                                                    |
| Server → client | `room:kicked`    | Return to arena                                                                                                                           |
| Server → client | `arena:error`    | `{message}` when room preparation/finalization fails                                                                                      |

The frontend must never calculate a final result to submit. It sends only input events and renders the server's result. `seq` starts at 0 per racer/race; duplicates are ignored, future sequences buffered, and unrecovered gaps become a trust signal after two seconds. Do not reuse an old sequence after reconnect: use `nextSeq` from the restored start packet.

## Example

```js
const session = await fetch('/api/v1/auth/guest', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'guest_racer' }),
}).then((r) => r.json());

const socket = io({ auth: { token: session.data.token } });
socket.emit('room:quick', { mode: 'quotes' }, console.log);
socket.on('race:start', ({ raceId, text, startAt }) => {
  // Capture actual key input, timestamp using the measured clock offset,
  // and flush batches every 200 ms. See frontend/src/hooks/useTyping.js.
});
```

## Private session archive

- `GET /users/me/sessions`: authenticated registered racer only. Optional `period=all|7d|30d`, `mode=all|quotes|code|hinglish|numbers`, `type=all|practice|multiplayer`, `page`, and `limit` (1–100, default 15). Returns summary KPIs, equal-window recent improvement, up to 100 chronological verified trend points, mode averages, and paginated history. DNF/flagged records remain visible but do not affect analytics.
- `GET /users/me/sessions/compare?ids=<raceId>[,<raceId>]`: one or two owned, completed sessions. Returns only the current racer's metrics, per-second WPM series, key mistakes, and saved text. A missing/unowned race returns 404; malformed IDs return 400; guests are denied.

Race records are the canonical session storage; no extra session write or migration is required. Session details and comparisons are private even though existing profile summaries and race standings are public.

## Endurance practice

A signed-in racer can send `practice:start` with `{ mode: 'quotes', enduranceMinutes: 3, ghost: 'none' }`. The server accepts `3` or `5` for `enduranceMinutes` and chooses the built-in English passage for that length. Omit `enduranceMinutes` for a sprint. With Endurance selected, the server chooses the passage even if the request includes `textId`.

The room snapshot includes `enduranceMinutes`. The `race:start` event includes `durationMs`, also on reconnect. The countdown timer is based on the shared `startAt` timestamp. Compute the race deadline as `startAt + durationMs` using the synchronized server clock.
