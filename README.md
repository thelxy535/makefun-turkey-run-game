# makefun-turkey-run-game

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/thelxy535/makefun-turkey-run-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/thelxy535/makefun-turkey-run-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

**Turkey Run — The Great Escape.** Thanksgiving is coming, and so is the farmer. You are the turkey: run 1,200 metres from the farmyard, through the barn yard, and out the kitchen door — or end up as dinner.

- **Run**: the turkey runs on its own; you steer the escape.
- **Jump** (Space / ↑ / W, or click): fences, hay bales, rolling pumpkins, the oven and the big carving knife. Press again mid-air for a double jump.
- **Slide** (↓ / S): under the low branches.
- **Dash** (Shift): a burst of speed with a cooldown — the farmer bar is always draining.
- **The farmer** chases from behind: the FARMER bar drains as you run, stumbling costs you a life and lets him close in, and corn pushes him back. If the bar empties, you are caught.
- **Pickups**: corn (+10, pushes the farmer back), a golden feather (a shield for one hit), pumpkin pie (an extra life).
- **Three zones, one escape**: Farmyard → Barn Yard → Kitchen, faster and denser as you go. Reach the kitchen door at 1,200 m to escape.
- Title, pause, caught and escaped screens, a best score kept in the browser, and synthesised sound (M to mute). No build step, no network: plain static files.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. Or serve `game/` with any static file server and open `game/index.html`.

---

<sub>Entered on [make.fun](https://make.fun/?ref={referral_code}&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
