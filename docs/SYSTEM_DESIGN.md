# TypeRace system design

## Architecture

```mermaid
flowchart LR
  Browser[React browser client] -->|REST /api/v1| API[Express routes]
  Browser <-->|Authenticated Socket.io| Arena[In-memory arena]
  Browser --> Clock[Median of five clock samples]
  Browser --> Input[Local input and 200 ms key queue]
  Input --> Arena
  Arena --> Replay[Server input reconstruction]
  Replay --> Trust[Scoring and anti-cheat]
  Trust -->|Final records| DB[(MongoDB)]
  API --> DB
  DB -->|Personal best timings| Arena
  Arena -->|10 Hz position and score| Browser
  API -->|Profiles, rankings, admin review| Browser
```

The frontend handles immediate typing feedback, route navigation, local settings, and rendering. The backend owns identity, room admission, state transitions, text selection, accepted key sequences, final scores, flags, and persistence. MongoDB is real in both development and production; only the way the process is started differs.

## Why these boundaries

The hot path stays in memory. Writing every progress update to MongoDB would increase latency without adding useful durable history. The server creates the race record for identity, buffers accepted keys in the arena, then writes participants and replay evidence after the race ends. Profiles, leaderboards, and admin pages read that persisted history.

Pure `reconstruct()` and `analyse()` functions have no transport or database dependency. Unit tests exercise calculations directly. Socket handlers validate transport data and authorize room actions. Route modules group identity, catalog, statistics, and moderation so changes have clear ownership.

## Room lifecycle

```mermaid
stateDiagram-v2
  [*] --> WAITING
  WAITING --> PREPARING: Host start / public wait / capacity
  PREPARING --> COUNTDOWN: Choose text, create race, startAt = now + 5s
  PREPARING --> WAITING: Preparation fails
  COUNTDOWN --> RUNNING: Server reaches startAt
  RUNNING --> SAVING: All done or DNF / first finisher + 120s
  SAVING --> FINISHED: Persist results, flags, timings and bests
  FINISHED --> WAITING: 8 seconds
```

Public rooms wait at most ten seconds and start immediately when full. With a single racer, an available saved top run is included as a ghost. Private rooms start on the registered host's command. Practice creates a one-player room. A five-minute safety limit handles races where nobody finishes. The first finisher starts the required 120-second deadline for all remaining racers.

A disconnect marks the racer offline and grants a 15-second grace window. Rejoining with the same account restores accepted keys, the next batch sequence, start time, and selected text for an already running race. Expiry causes DNF. Waiting-room departure removes the player; host ownership transfers to the longest-present connected registered racer, or the next connected participant when no registered racer remains. Guest hosts still cannot use registered host controls.

The selected text body is omitted from waiting/countdown snapshots. Only `race:start`, sent at the server start time, reveals it. The countdown timestamp is known earlier; this gives all clients a common deadline without revealing the paragraph in advance.

## Clock and input flow

```mermaid
sequenceDiagram
  participant C as Browser
  participant S as Arena server
  participant D as MongoDB
  loop Five samples
    C->>S: time:ping {t0}
    S-->>C: serverNow
    Note over C: offset = serverNow - (t0 + RTT/2)
  end
  S-->>C: room:state {status: COUNTDOWN, startAt}
  Note over C: Local countdown uses median offset
  S-->>C: race:start {raceId, text, startAt}
  loop Every 200 ms
    C->>S: race:keys {raceId, seq, keys:[{k,t}]}
    Note over S: Validate, reorder, reconstruct, score
  end
  loop Every 100 ms
    S-->>C: race:progress {players}
  end
  S-->>C: race:result for this racer
  S->>D: Final race, timings, flags, bests
  S-->>C: race:results and resetAt
```

The clock offset also tolerates a client wall clock being wrong. Relative key timestamps are checked against the server elapsed time, and the final duration cannot claim a value far ahead of the server timeline. The score uses the larger of the accepted finishing timestamp and server elapsed time, with a small transport allowance for batching. Timing tolerance reduces false positives from ordinary network delay; it does not turn a client score into an authoritative result.

Local input never waits for a socket acknowledgement. An incorrect character blocks advancement until Backspace removes it. Further blocked character attempts still count against accuracy on both sides. Input batches carry monotonic sequence numbers. Duplicates are ignored; a recovery window buffers future sequences. A missing sequence waits up to two seconds, then adds `SEQ_GAP` and resumes from the available sequence. Timestamp regressions/future timestamps add a hard clock plausibility signal. Reconnected clients resume at the accepted next sequence.

### Car motion and race authority

The browser starts animating your car from locally accepted keystrokes. Short animation steps add together when you type quickly and finish easing out within about 2.5 seconds of the last key. The visual position settles at the distance from accepted local input. Competitor positions and finish order follow the server’s race events.

## Scoring

For `m = elapsedMs / 60000`:

```text
grossWpm = (final reconstructed buffer length / 5) / m
netWpm   = max(0, grossWpm - uncorrectedErrors / m)
accuracy = correct character attempts / all character attempts * 100
```

Backspace is excluded from the accuracy denominator. Corrected mistakes remain in the denominator. Gross WPM uses the final reconstructed buffer length so corrected mistakes do not inflate progress: 230 final characters over 40.6 seconds gives **68 WPM**, with **96.2% accuracy** for nine corrected mistakes. A unit test protects that interpretation.

Final order is determined by the server processing completed reconstructions. The server never accepts WPM, position, accuracy, or finish place from clients. Small live score differences caused by network batching are expected; the saved result is authoritative.

## Anti-cheat and review

The server reconstructs every run from accepted keystrokes and compares it with the server timeline. Plausibility checks cover a configured speed ceiling, short-burst speed, inter-key timing variance, paste reports, lost focus while progress continues, missing input sequences and clock inconsistencies. No single check decides a race: results are scored with weighted evidence, and the strongest signals raise a hard flag.

Flagged results remain in race history with their reasons and timings but are excluded from leaderboard qualification and bests. An administrator reviews the stored replay and either confirms or dismisses the flag. Dismissal restores eligibility and, where appropriate, the saved best. A confirmed flag does not automatically suspend the account.

## Persisted records

| Collection    | Purpose                                                                                | Key indexes / retention                                          |
| ------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| users         | Username/email, bcrypt hash, role, ban, token version, settings                        | Unique username and email; hashes excluded from ordinary queries |
| texts         | Original body, mode, difficulty, source, approval state                                | Selected only when ACTIVE                                        |
| rooms         | Private invite configuration                                                           | Unique six-character code; active player state is in memory      |
| races         | Start/end, mode, practice flag, participant scores, per-key aggregates and WPM samples | Participant userId + startAt; mode + startAt + participant WPM   |
| keystrokes    | Accepted timing arrays and SHA-256 checksum                                            | Unique raceId + userId; expiresAt TTL for non-best runs          |
| personalbests | User/text best and reference to replay                                                 | Unique userId + textId                                           |
| flags         | Reasons, score, review state and reviewer                                              | Durable review evidence                                          |

Weak-key aggregates are derived from the `keyStats` saved within participant results instead of maintaining a separate mutable keystats collection. This avoids two sources of truth in a small deployment. Best replay expiry is removed to keep ghosts available; non-best runs expire after 30 days. Guest results appear in race participants but have no persistent account or replay/best/leaderboard entry.

## Rankings and analytics

Profiles show average/best WPM and accuracy from unflagged non-DNF results, total recorded runs, recent history, and the latest 30 valid runs for trends. Practice is included in personal improvement statistics.

Leaderboards exclude practice, guests, DNF, flagged results, and suspended users. A registered user qualifies after ten completed unflagged multiplayer races across their history. Their best eligible result in the selected mode/period supplies the score. Daily uses midnight UTC; weekly is a rolling seven-day window; all-time includes all eligible history. There is no destructive daily reset job: period filters produce the current board directly.

## Security and operational choices

- Passwords are bcrypt-hashed at cost 12; input limits enforce the bcrypt UTF-8 byte ceiling.
- JWTs expire in one day for accounts and two hours for guests.
- Registered sessions check current account status and token version. Logout increments the version and closes matching sockets; suspension closes current sockets and prevents new sessions. Socket lifetimes also end at token expiry.
- Host operations verify identity and room status on the server. Admin actions use role middleware. Replay access is limited to owners, admins, or saved best runs.
- Zod validates bodies/events. JSON has a 32 KB body limit; socket packets are limited to 32 KB. MongoDB operators and dotted object keys are rejected. The application does not spread user input into database query filters.
- Auth endpoints are rate-limited; key batches allow at most ten per second and 60 keys per batch. General socket actions also have a per-connection event budget. Accepted per-racer input is capped.
- Helmet, exact-origin CORS, a restrictive production CSP, consistent errors, secret environment variables, and ignored runtime data are included.

## Performance and scaling

The load test exercises 50 concurrent racers across seven rooms and records send-to-progress latency on localhost.

Progress is emitted at 10 Hz with compact per-player summaries; CSS transforms smooth visual motion between samples. All active player summaries are sent each tick for recovery simplicity, rather than only changed players. At this scale that fits the measured latency budget. A larger deployment can emit deltas plus periodic snapshots.

For multiple server instances: use a Socket.io Redis adapter, sticky sessions where required by polling, shared room ownership/leases, and persist recoverable race checkpoints. Transactional/outbox finalization, aggregate analytics for long histories and durable moderation audit events support larger deployments. The current implementation keeps one arena owner per server process; horizontal scaling requires those changes first.

## Verification

Unit tests cover scoring formulas, recovery and session analytics. Integration tests use real MongoDB, HTTP and sockets, including sequence recovery and reconnect behavior. The browser test types with a real keyboard and checks responsive layouts, while the load test covers concurrent rooms. The development launcher and Docker configuration provide reproducible local environments.

## Session archive and personal comparisons

The `/sessions` frontend tab reads the current account's completed Race records through `routes/sessions.js`; it does not duplicate the race-finalization write. Existing histories appear immediately. Private handlers enforce account ownership and guest restrictions before returning per-run text, key errors, or timing samples.

`services/sessions.js` computes filtered averages, best speed, total verified practice time, mode averages, and up to 100 latest verified trend points. Speed consistency is `max(0, 100 - standardDeviation(WPM) / mean(WPM) * 100)` and is unavailable below two verified runs. Recent improvement compares the latest N verified runs with the preceding N, with N = min(5, floor(validCount/2)). Empty/insufficient-data views avoid invented improvement scores.

Comparisons preserve selection order (Run B minus Run A), show each run's speed timeline and mistake keys, and label comparisons across different texts as contextual rather than directly comparable finish times. DNF/flagged runs stay inspectable but do not contribute to progress summaries. Filters affect summaries, charts, and history together. Selection can span history pages.
