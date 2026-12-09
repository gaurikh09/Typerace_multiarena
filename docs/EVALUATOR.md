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

Start the seeded development app with `npm run dev` in one terminal. From the repository root in a second terminal, run `npm run test:browser`. The suite defaults to `http://127.0.0.1:5173`. Set `TEST_BASE_URL` if the local app runs at a different URL or `TEST_BROWSER_PATH` to select a browser executable. If no compatible browser is installed, run `npx playwright install chromium` first.

The suite uses the seeded local racer and admin accounts. Use the hosted multiplayer walkthrough below to verify the public game with accounts registered there.

## Distinguish fixtures from live behavior

Historical leaderboard records are synthetic seed fixtures. Test harness users and paragraphs exist only inside temporary databases. Neither is represented as real users currently racing. The home online counter comes from actual socket connections, and live scoring/persistence is exercised by the integration and browser tests.

## Submission items your team supplies

Add the team’s roll numbers and narrated demo to the submission. Use the live game and health URLs below for the hosted walkthrough.

## Hosted multiplayer walkthrough

1. Open the [backend health endpoint](https://typerace-p3-api.onrender.com/api/v1/health) and wait for `database: connected`.
2. Open [TypeRace](https://p3-six-kohl.vercel.app/) with two separate browser profiles and sign in with different accounts.
3. Create a private room in one profile. Join with the invite code in the other, then start from the host profile.
4. Finish in both windows. Confirm the same passage, two results in the same room and a new multiplayer entry in each account’s Sessions history.
