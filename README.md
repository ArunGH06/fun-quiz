# Fun Quiz 🎉

A live, speed-scored quiz app built for the office: one person hosts on a TV,
everyone else joins from their phone by scanning a QR code, and the game
plays out in real time — questions, countdowns, answer reveals, a live
leaderboard, streak flames, confetti, and a final podium.

**Features**
- Real-time multiplayer quiz over WebSockets (Socket.IO), no player accounts needed
- Player, host (TV), and admin (quiz builder / game control) surfaces
- Join by PIN + QR code, pick a fun avatar
- Live leaderboard with rank changes and 🔥 streak badges for players on a hot streak
- Confetti + sound effects (mutable) on correct answers and the final podium
- Results saved after every game (SQLite by default, Postgres optional)
- Ready to play: comes with three sample quizzes — 🏏 Cricket Classics (10 questions),
  🌍 World Capitals (20), and 🧠 General Knowledge (10)
- Runs as a single process for events — the backend serves the built frontend, so
  everyone just opens one URL on the LAN

## Screenshots

<p align="center">
  <img src="screenshots/host-podium.png" alt="Final podium with confetti and the full leaderboard" width="860">
</p>

### On the big screen (host)

| Lobby: scan the QR code or enter the PIN | Live question with countdown |
|---|---|
| ![Host lobby with QR code, game PIN and joined players](screenshots/host-lobby.png) | ![Host showing a question with four colored answers and a timer](screenshots/host-question.png) |
| **Reveal: how everyone answered** | **Leaderboard with 🔥 streaks** |
| ![Answer distribution with the correct answer highlighted](screenshots/host-reveal.png) | ![Leaderboard with avatars, scores and streak badges](screenshots/host-leaderboard.png) |

### On players' phones

| Join and pick an avatar | Tap an answer | Instant feedback | Final placement |
|:---:|:---:|:---:|:---:|
| <img src="screenshots/player-join.png" alt="Join screen with PIN, name and avatar builder" width="190"> | <img src="screenshots/player-question.png" alt="Phone answer buttons" width="190"> | <img src="screenshots/player-reveal.png" alt="Correct answer with points earned and rank" width="190"> | <img src="screenshots/player-final.png" alt="Final results on the phone" width="190"> |

### Admin: build quizzes and run the game

![Admin quiz list with the three sample quizzes](screenshots/admin-quizzes.png)

---

## Quick start

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/) and nothing else.

On **Mac or Linux**:

```bash
./start.sh
```

On **Windows**, in PowerShell from the project folder:

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

This builds and starts everything, then prints the admin address and passcode. Players join
from any phone on the same Wi-Fi by scanning the QR code on the host screen. The first run
takes a few minutes; later ones are quick.

1. Open the **admin** address and enter the passcode. Three sample quizzes are ready to play,
   or create your own.
2. Start a game and press **Open Host screen**; put that on the TV.
3. Everyone scans the QR code, and you start the quiz from the admin page.

Stop it with `docker compose stop`. Your quizzes are kept. `docker compose down -v` also
deletes them.

**Port 8000 already in use?** Pick another one: `PORT=8010 ./start.sh`, or on Windows
`$env:PORT = "8010"; .\start.ps1`.

**Phones can't connect?** Check that they are on the same Wi-Fi (not a guest network) and that
your firewall allows incoming connections on port 8000.

### Admin passcode

The first start creates a random passcode, and the start scripts print it. It stays the same
across restarts. To see it again at any time:

```bash
docker compose exec app python -m app.auth
```

**To choose your own**, create a file named `.env` next to `docker-compose.yml`:

```
ADMIN_PASSCODE=pick-something-hard-to-guess
```

Then run the start script again. The `.env` file is already ignored by git, so the passcode
won't be committed. Choose something players can't guess: they are on the same Wi-Fi as the
admin page, and anyone with the passcode can see the answers, control the game and edit
quizzes. Common defaults like `changeme` are refused.

## Development

You need Python 3.12+, [`uv`](https://docs.astral.sh/uv/), and Node.js 22+.

```bash
./run.sh
```

This starts the backend (`:8000`, auto-reload) and the Vite dev server (`:5173`), installing
dependencies if needed. The database is created and updated automatically. Open
`http://localhost:5173/admin`; the passcode is printed at startup, or run
`cd backend && uv run python -m app.auth`. Stop both with `Ctrl+C`.

To run without Docker or the dev server, build the site and let the backend serve it:

```bash
cd frontend && npm ci && npm run build
cd ../backend && uv run uvicorn app.main:asgi --host 0.0.0.0 --port 8000
```

### Using Postgres instead of SQLite

SQLite is plenty for a single machine. To use Postgres, set `DATABASE_URL` in `backend/.env`.
One is bundled:

```bash
docker compose up -d db
# DATABASE_URL=postgresql+asyncpg://fun_quiz:fun_quiz@localhost:5433/fun_quiz
```

## Sample quizzes

The samples live in [`backend/app/samples/`](backend/app/samples/), one JSON file per quiz, in
the same format the quiz API accepts. To add a new theme, drop in another file (they are added
in file-name order). Each question needs exactly 4 options with one marked correct. Pick facts
that won't go out of date, and write the questions yourself rather than copying a quiz site.
New sample files only reach new databases.

## How to play

- **Admin** (`/admin`): create/edit a quiz (title, questions, 4 options each, one correct,
  per-question time limit and points), then start a game to get a PIN.
- **Host** (`/host?pin=<PIN>`): the shared screen — shows the lobby with joining players, the
  live question + countdown, the answer-distribution reveal, the leaderboard between
  questions, and the final podium. It only displays; advance the game from `/admin`.
- **Player** (`/`): enter the PIN, pick a name + avatar, then tap an answer each round as fast
  as you can — speed and correctness both score points. Watch your rank, streak, and final
  placement.

## Config

All optional. For Docker, put them in a `.env` file next to `docker-compose.yml`; for
development, in `backend/.env` (see `.env.example`).

- `ADMIN_PASSCODE` — protects `/admin`, the quiz API and game controls. If unset, a random one
  is generated and kept in the data folder (`changeme` is ignored). Ten wrong attempts within a
  minute lock that address out until the minute passes.
- `DATABASE_URL` — defaults to a SQLite file in the data folder.
- `DATA_DIR` — the data folder. Defaults to `backend/data`, or the `fun_quiz_data` volume in Docker.
- `HOST_IP` — the address to put in the QR code, if the app can't detect it.
- `SEED_SAMPLE_QUIZZES` — defaults to `true`: the first start on a new database adds the
  sample quizzes. They are added only once, so any you delete stay deleted, and a database
  that already has quizzes never gets them. Set to `false` to start empty.
- `PORT` — Docker only; defaults to `8000`.
- `default_time_limit_s` (default `12`) and `default_points_max` (default `1000`) — per-quiz
  defaults for question timing and max points; overridable per question in the quiz editor.
- Game results (final scores, per-question answers) are saved to the database once a game
  finishes, so history survives restarts.

## Tests

```bash
cd backend && uv run pytest
cd frontend && npm run test -- --run
```

Backend tests use a temporary SQLite database. Set `TEST_DATABASE_URL` to run them against
Postgres instead; everything in that database is dropped.

---

## The "Fun Quiz Hour" hosting playbook

Turn this into a recurring office tradition:

- **Cadence**: a standing Friday-afternoon slot (30 minutes), same time every week.
- **Themes**: rotate through company trivia, movies/music, guess-the-baby-photo, and
  two-truths-and-a-lie. Mix it up so it stays fresh.
- **Format**: ~15–20 questions at ~12 seconds each keeps it snappy — long enough to think,
  short enough to stay energetic.
- **Prizes**: small prizes (coffee vouchers, snacks, bragging rights) for the top 3 on the
  podium.
- **Continuity**: last week's winner picks next week's theme — keeps ownership rotating and
  gives everyone a reason to come back.
- **Setup on the day**: project `/host` on the meeting-room TV, run
  `./start.sh`, and post the QR code (or the join URL + PIN) in the team chat a couple minutes before
  kickoff so latecomers can jump in.

---

## License

MIT — see [LICENSE](LICENSE). Free to use, modify, and share.

## Credits

- Avatars: [DiceBear](https://www.dicebear.com/) "Avataaars" style, based on Avataaars by Pablo Stanley
- Fonts: [Inter](https://rsms.me/inter/) and Cormorant Garamond via Google Fonts (SIL Open Font License)
