# Campus.exe

School Is Not Normal and College Is Cursed add eighteen independently registered levels. College unlocks after School and adds the Attendance Ghost system, campus encounters, and the HOD finale. Life.exe Has Crashed and Reality Corrupted add 17 more levels, reusable boss phases, and a voiced finale. The original three chapters and After Class electives remain in the library. The level studio, ten templates, schema validator, publishing commands and save migration are documented in CONTENT_GUIDE.md.

Run npm ci and npm run dev. Open /?editor=1 for the internal studio, /?library=1 for published levels, and /?arena=1 for the character lab. Use npm run build and npm run preview for the offline-capable production build.

Run npm test and npm run test:e2e. Set PLAYWRIGHT_CHANNEL=msedge for installed Edge. CHARACTER-ART.md and AUDIO-COVERAGE.md track authored asset coverage.


## School Is Not Normal verification

The production build validated 14 levels. All 13 unit tests passed. Edge cleared all eight school levels from start to finish. The serial regression run passed 21 of 22 cases. Silent Study Period missed its crouch timing in that run and passed three consecutive isolated reruns after the test held crouch through the quiet zone.

## College Is Cursed verification

The final build validated 24 levels across six chapters. All 14 unit tests and all 33 Edge tests passed. Browser coverage includes the stable school prerequisite, all ten college routes from start to exit, attendance recovery, the gravity barrier, and a reload during the HOD encounter.

## Life.exe Has Crashed and Reality Corrupted verification

The build compiled 41 levels and all 15 unit tests passed. The final Edge build passed all 50 distinct browser checks across split runs. The full run stopped after 41 passes when the host exited. The focused System run verified its checkpoint reload, softer ending and saved achievement, and all eight remaining School checks passed separately.

## Comedy event director

The core comedy pack includes 54 events in 12 categories. Profiles, random event controls and streamer bleeps are in Settings. The level studio previews comedy cues, validates dialogue exports and simulates a seed.

The full regression passed all 54 Edge checks with one Canteen Royale retry. After tightening boss protection and pack validation, the final build validated all 41 levels, all 19 unit tests passed, and the seven focused Edge checks passed on their first attempt.

## Illustrated interface

The title screen opens the campaign map, saved runs, Daily Chaos, Speedrun, Locker and settings. Chapter artwork, palette rules, social art, cover art and provenance are in ART_GUIDE.md. Runtime records now track best times, retries and collected items by stable level ID.

The production build validated 41 levels and all 19 unit tests passed. The full Edge suite logged 57 passes, one pass on retry, and one HUD height failure. The HUD was compacted and all eight focused Edge checks passed on the final build, covering the title, campaign map, mobile layout, gamepad, settings, Daily Chaos, cinematic controls, and the affected movement and campaign routes.

## Progression and ongoing releases

Stable guest saves, trophies, coins, cosmetic equipment, seeded Daily Chaos and route-category personal bests are playable. Streamer Desk supports clean dialogue, local votes, session markers and link sharing. Clearing a route can export a branded PNG result card.

Extra Detention installs the optional Router Detention pack and supports hash verification and rollback. The optional Node and SQLite service provides revisioned account sync, deletion and authorized release staging, playtests and publication. See [LIVE_CONTENT.md](LIVE_CONTENT.md) for the independent release workflow and trusted leaderboard contract.

Production validated 41 base levels and one optional pack. All 26 unit tests and the live-service integration passed. Edge passed all 61 full regression checks, with the Canteen Royale and HOD checks passing on retry. Both passed directly in the seven-case focused rerun.

## Release candidate

Built the standalone distribution and nested HTML5 archive. Fixed switch input and the HOD phase hazard, added the student handbook, reduced offline precache and added deployment, backup, security and QA tooling. All 42 levels and seven boss encounters cleared across the full Edge run and the targeted Canteen Royale reruns. See [RELEASE.md](RELEASE.md) for measurements, exact commands and remaining launch gates.

## Level One visual pacing

Late Again now plays across the bedroom, campus entrance, courtyard and classroom wing, with two illustrated transition arches, outdoor props, a collectible detour and an updated map. The alarm, register and exit objectives remain stable. The level version is 1.0.1. Edge completed the full opening-to-classroom route. The refreshed browser ZIP is 8,628,042 bytes.
