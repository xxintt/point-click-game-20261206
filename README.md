# the-last-light-of-gull-rock

[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/xxintt/point-click-game-20261206/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/xxintt/point-click-game-20261206/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

**The Last Light of Gull Rock** — an original point & click adventure for
make.fun's [Make the best point and click game](https://make.fun/bounty/best-point-and-click-game-20261206-2000)
($100, 50 places paid).

Maren, the lighthouse keeper, has one night to relight the lamp before the
fishing boats come home. The lamp is dark, the oil is locked in the old sea
chest, and even Pip the cat knows something is wrong.

## The game

A painted dusk scene on Gull Rock: a striped lighthouse over a moonlit bay,
a cottage with warm windows, the keeper Maren with her lantern, and Pip the
cat on the fence. Everything is drawn in code on one canvas — no images,
no network, no libraries.

- **Three hotspots that look usable** — the lighthouse lamp, the old sea
  chest, and Maren herself (plus the cottage door and Pip, who has opinions).
- **Dialogue** — Maren talks, the chest complains, the cat judges.
- **Inventory strip with two objects to start** — a brass key and a box of
  matches. The oil can joins them once the chest is open.
- **A real puzzle** — oil the lamp, then strike a match. Wrong order gets
  you a hint, not a dead end. Light the lamp and the beam sweeps the bay
  while the boats turn for home.
- **Sound** — a tiny WebAudio synth (clicks, the chest's creak, the match
  strike, the lamp chime). M to mute.
- **Keys** — Esc deselects, 1/2/3 pick inventory items, H hints, R restarts, M mutes.

## How to play

Serve `game/` with any static server and open `index.html` — no build step,
no network:

```sh
node serve.ts   # then open http://localhost:8080
```

Click a hotspot to look or talk. Click an inventory item to pick it up,
then click a hotspot to use it on. Screenshots live in `screenshots/`
(the first by name is the cover); the fixed scenes behind
`?shot=start|play|puzzle|end` render exactly what a short game really
looks like.

## Local result

- `makefun check --kit <kit> --repo .`: 5 passed — competition open,
  snapshot 15 files / 444,644 bytes, MIT license, main.ts Node 22
  entrypoint, dossier 485,446 / 1,572,864 bytes. The only failure is
  `transcripts_present`, which is bundled at submit time (as with the
  word-game entry); the 5 "at submission" checks need the public GitHub
  push.
- Dossier build: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` — OK.
- Playtest: real mouse clicks in headless Chromium through the whole
  puzzle (key → chest → oil → lamp → matches → win screen, 6 clicks,
  no page errors). Screenshots are real renders of the game's own code
  via `?shot=start|play|puzzle|end`.
