# lexichain-word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/fitriadin/lexichain-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/fitriadin/lexichain-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Lexichain is a last-letter chain word game: trace words on a 5×5 letter board, and every word you bank hands its final letter to the next word as its required first letter — CAT → TOP → PIG → GUM. Each link in the chain raises your score multiplier (up to ×5), but the chain breaks if you go 20 seconds without scoring. The board is generated so a chain-valid word is always traceable, and a Hint button (3 per round) proves it.

## How to play

- **Trace** words of 3+ letters through touching tiles (diagonals count, no tile twice in one word). Drag or click tile to tile; click the last tile again, press Enter, or use Submit to bank the word. Backspace steps back, Esc clears, and typing letters extends the path too.
- **The chain rule:** after the first word, every word must start with the previous word's last letter. The banner at the top always shows the letter you need.
- **Scoring:** letter values (shown on each tile) × length bonus (4 letters ×1.5, 5 ×2, 6+ ×3) × chain multiplier (×1, ×2, ×3 … capped at ×5). A gold tile doubles the word; a pearl tile adds 5 seconds.
- **The round:** 120 seconds. The end screen recaps your score, best word, longest chain, and the full word chain in order.
- **Feedback is specific:** a rejected word says exactly why — "Must start with E", "Not in the dictionary", "At least 3 letters", or "Already used this round".

## Run it

```sh
node serve.ts
```

Then open http://127.0.0.1:8137/ in a browser. The game is plain static files under `game/` — any static server works, and it makes no network requests. Screenshot scenes are staged with `?scene=title|play|combo|end&seed=7` (see `shots.json`).

## Layout

- `game/` — the game itself: `index.html`, `style.css`, and `src/` modules split by job (dictionary, tuning, seeded RNG, board generation + chain solver, game state, input, rendering, sound, screenshot scenes, boot).
- `main.ts` — the make.fun hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored library in `vendor/makefun-game.ts`.
- `screenshots/` — four renders of the game (play, title, combo, end).

---

<sub>Entered on [make.fun](https://make.fun/?ref=3jqkx1q8&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
