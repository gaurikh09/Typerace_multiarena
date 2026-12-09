# Independent evaluation guide

## Fresh-machine automated check

1. Install Node.js 22.13+ and npm 10+.
2. Open the project root containing `frontend/`, `backend/`, and `package-lock.json`.
3. Run `npm ci` with internet access. Installation downloads the official local testing MongoDB runtime if needed.
4. Run `npm run check`. This covers lint, unit tests, frontend production compilation, and real database/HTTP/socket integration.
5. Run `npm run test:load` for 50 concurrent racers over seven rooms. Inspect `docs/validation/load-result.json`.

No cloud credentials or shared development database are required for these isolated tests. Do not set a production `MONGO_URI` for them: the harness supplies its own database. A test failure exits nonzero.

## Interactive feature walkthrough

Run `npm run dev` and open `http://127.0.0.1:5173`.

1. **Identity:** create an account, sign out, try an incorrect password, then sign in. Guest Quick Race works without registration.
2. **Multiplayer:** use two independent browser profiles/contexts or private windows, with different accounts. Create a room as one racer; copy its invite link into the second window. The host starts a five-second countdown. No paragraph appears before GO. Type in both windows and watch the cars move.
3. **Typing:** deliberately type a wrong character. It turns red, and advancement waits for Backspace. Finish the paragraph to receive server WPM, accuracy, time, and place. Both participants must finish, otherwise the first finisher's 120-second deadline ends the race for everyone.
4. **Private host:** change the mode while WAITING, test capacity, and remove another waiting racer. A non-host cannot start, kick, or change settings. Leave the room and observe host transfer.
5. **Recovery:** during RUNNING, briefly disable/re-enable the connection or reload with the same session. The server restores accepted input and sequence within 15 seconds. After that, the run becomes DNF.
6. **Practice/ghost:** sign in as `neha@demo.com`, open Practice, choose a text and the fastest run ghost. Texts without a prior run simply omit the ghost. A completed practice run appears in the profile but not multiplayer qualification.
7. **Analytics:** visit My stats for KPIs, trend, recent runs, and the key-error heatmap. Hover keys for exact error counts. Open the leaderboard and change period/mode. Users need ten unflagged completed multiplayer runs to qualify.
8. **Moderation:** sign in as `admin@demo.com`. Open a seeded flag and play/scrub its stored replay. Dismissal restores eligibility; confirming retains the flag. Suspension is a separate action. Review and approve a racer-submitted text, edit/disable a catalog text, inspect room metrics.
9. **Anti-cheat:** run `npm run test:integration`: it sends a real-time 400 WPM bot, confirms the server flag, checks exclusion, then tests admin review. This uses an isolated database. The two seeded admin flags also provide replay demonstrations.
10. **Presentation:** open preferences, switch three themes, change typing size, toggle key sounds, and inspect mobile pages at 360 px.

## Browser automation

With the seeded development app running, `npm run test:browser` drives the interface and saves screenshots. On machines without Chrome/Edge or a Playwright Chromium installation, run `npx playwright install chromium` first. The browser test types a real paragraph with a corrected mistake and checks the verified result.

## Distinguish fixtures from live behavior

Historical leaderboard records are synthetic seed fixtures. Test harness users and paragraphs exist only inside temporary databases. Neither is represented as real users currently racing. The home online counter comes from actual socket connections, and live scoring/persistence is exercised by the integration and browser tests.

## Submission items your team supplies

The code and documentation are prepared locally. Add real team names/roll numbers, make each actual member's own reviewed contribution, publish only when you choose, configure any live hosting, and record the requested narrated demo. No fake commit history or public URLs have been generated.
