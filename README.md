[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/alejandroerros-code/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/alejandroerros-code/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Golden Boot Derby

A four-a-side arcade soccer match, built for make.fun's
[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600)
bounty ($100 in USDC).

You are the Blues. Control the ringed player nearest the ball against a red
AI side, with a goalkeeper on each side and a two-minute clock. Dribble,
pass, charge a shot, tackle back — most goals wins, then the full-time
whistle blows and you can run it back.

## How to play

- **Move:** WASD or arrow keys. **Sprint:** Shift.
- **Shoot:** Space (hold to charge the shot). Without the ball, Space is a
  tackle lunge.
- **Pass:** X, to the nearest teammate.
- **Pause:** P or Esc. **Restart:** R. **Mute:** M.
- **Difficulty:** press 1 (Easy), 2 (Normal) or 3 (Hard) on the title screen.
- **Goal:** outscore the Reds before the two-minute clock runs out.

## Play it

Open `game/index.html` in a desktop browser — no build step, no network, just
static files. Or serve it locally, e.g. `python3 -m http.server --directory game 8080`.

## What is in here

- `game/` — the game itself: `index.html` and its ES modules under `src/`
  (`config`, `random`, `world`, `render`, `input`, `sound`, `shots`, `main`),
  plain canvas art drawn in code, WebAudio sound synthesised in code, no
  assets borrowed from anywhere.
- `screenshots/` — four real renders of the game running in a browser:
  kick-off, mid-play, a goal celebration, and full time.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output`
  and writes `/output/dossier.json` with the kit's vendored library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=9nx4qz6b&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
