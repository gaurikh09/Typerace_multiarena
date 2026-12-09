# Realtime Socket.IO Protocol Reference

Detailed specification of the Socket.IO connection lifecycle, acknowledgements, keystroke batching, recovery windows, and room state transitions implemented in `backend/src/realtime/rooms.js` and `frontend/src/lib.jsx`.

---

## 1. Connection, Authentication, & Limits

- **Transport**: Socket.IO (`io(origin, { auth: { token } })`), supporting WebSocket with automatic polling fallback when proxies block initial WebSocket handshakes.
- **Handshake Auth**: Every connection passes `verifyToken(socket.handshake.auth.token)`. Invalid, expired, banned, or token-version-mismatched JWTs fail the handshake.
- **Token Expiry Timer**: On connection, the server schedules `socket.disconnect(true)` at `user.exp * 1000`.
- **Packet Size Limit**: `maxHttpBufferSize: 32000` bytes.
- **General Rate Limit**: At most `40` client events per `1000` ms per socket (`RATE_LIMIT`).
- **Key Batch Rate Limit**: `race:keys` additionally enforces at most `10` batches per `1000` ms per racer and `1–60` keys per batch.

### Standard Acknowledgement Envelope

Every client-to-server event accepts an acknowledgement callback:

- **Success**: `{ "success": true, "data": ... }`
- **Failure**: `{ "success": false, "error": { "code": "ERROR_CODE", "message": "Human-readable message" } }`

---

## 2. Room State Machine

```text
WAITING ──(host start / 10s public timer / room full)──> PREPARING
PREPARING ──(text & race created, startAt = now + 5000ms)──> COUNTDOWN
PREPARING ──(DB or text lookup error)──> WAITING (emits arena:error)
COUNTDOWN ──(server reaches startAt)──> RUNNING (emits race:start)
RUNNING ──(all finished OR 120s after first finish OR 5m safety / endurance limit)──> SAVING
SAVING ──(Race, Keystroke, Flag, PersonalBest saved)──> FINISHED (emits race:results)
FINISHED ──(8 seconds)──> WAITING (disconnected players pruned, state reset)
```

### Room Cleanup

- In `broadcast()` (every `100` ms), empty rooms older than `600000` ms (10 minutes) have their timers cleared and are removed from `this.rooms`.

---

## 3. Client-to-Server Events

| Event | Access | Payload Schema | Server Behavior |
| --- | --- | --- | --- |
| `time:ping` | Any socket | `{ t0 }` | Returns `{ t0, serverNow }` via ack and emits `time:pong` |
| `room:quick` | Any socket | `{ mode? }` | Joins an open `PUBLIC` `WAITING` room for `mode` (`< 8` players) or creates one |
| `room:join` | Any socket | `{ code }` | Joins room (`^[A-Z0-9]{6}$`); restores state on reconnect |
| `room:leave` | Any socket | `{}` | Leaves current room; starts 15s grace timer if race is active |
| `room:start` | Registered host | `{}` | Transitions `WAITING` room to `PREPARING` -> `COUNTDOWN` |
| `room:settings` | Registered host | `{ mode }` | Updates `mode` while `WAITING`; persists to `PrivateRoom` if `PRIVATE` |
| `room:kick` | Registered host | `{ userId }` | Emits `room:kicked` to target socket and removes from `WAITING` room |
| `practice:start` | Registered racer | `{ mode, textId?, enduranceMinutes?, ghost? }` | Creates a 1-player `PRACTICE` room and starts immediately |
| `race:keys` | Active racer | `{ raceId, seq, keys: [{ k, t }] }` | Validates, buffers/reorders sequence, runs `reconstruct()`, finishes player on completion |
| `race:signal` | Active racer | `{ type: 'paste' \| 'blur' \| 'focus' }` | Records client trust signals while `RUNNING` |

---

## 4. Server-to-Client Events

| Event | Timing | Key Payload Fields |
| --- | --- | --- |
| `room:state` | Join, leave, start, settings, finish, reset | `code`, `type`, `hostId`, `mode`, `maxPlayers`, `enduranceMinutes`, `status`, `startAt`, `raceId`, `textLength` (only when `RUNNING`), `resetAt`, `players` |
| `race:start` | When `COUNTDOWN` reaches `startAt` (and on reconnect during `RUNNING`) | `raceId`, `text`, `textId`, `startAt`, `durationMs?`, `ghost?`, plus `restoredKeys` and `nextSeq` on reconnect |
| `race:progress` | Every `100` ms (`10 Hz`) while `RUNNING` | `{ serverNow, players: [{ userId, pos, wpm, done, connected, place, dnf }] }` |
| `race:result` | Immediately when a player finishes (or DNF) | `{ userId, username, guest, place, netWpm, grossWpm, acc, timeMs, dnf, flagged, reasons, keyStats, wpmSeries }` |
| `race:results` | After DB persistence in `finish()` | `{ raceId, results, resetAt }` |
| `room:kicked` | On `room:kick` | No payload; client navigates home with notice |
| `arena:error` | When async preparation/finalization fails | `{ message }` |

---

## 5. Keystroke Sequence Recovery & Reconnect Rules

1. **Monotonic Sequences**: Clients start at `seq = 0` per race and increment by `1` per 200 ms batch.
2. **Duplicates**: Any batch with `seq < p.nextSeq` or already in `p.pending` returns `{ duplicate: true }` without mutating `p.keys`.
3. **Out-of-Order Recovery**: Batches with `p.nextSeq < seq <= p.nextSeq + 30` are buffered in `p.pending`.
   - If the missing `nextSeq` arrives within `2000` ms, all contiguous buffered batches are consumed in order with **no** `SEQ_GAP` penalty.
   - If `2000` ms elapse with a gap remaining, `p.signals.seqGap = true` is set, `p.nextSeq` jumps to the lowest pending sequence, and consumption resumes.
4. **Timestamp Plausibility**:
   - Each key must satisfy `t >= p.lastT` and `t <= Date.now() - r.startAt + 250`.
   - Violations set `p.signals.clock = true` (`CLOCK_MISMATCH`).
   - Total accepted keys per player per race are capped at `20,000`.
5. **Disconnect & Reconnect**:
   - Socket disconnect during `RUNNING`, `COUNTDOWN`, or `SAVING` triggers a `15,000` ms grace timer.
   - If the racer is `hostId`, host ownership immediately transfers to the longest-present connected registered racer (or next connected racer).
   - Rejoining before expiry cancels the timer and re-emits `race:start` with `restoredKeys` and `nextSeq` so the client continues seamlessly.
