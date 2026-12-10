# Building a Campus.exe level

Run `npm run dev` from `campus-exe` and open `/?editor=1`. The public build excludes the studio. Set `VITE_CONTENT_EDITOR=1` only when building an internal preview. Use separate internal hosting if that build needs access control.

1. Choose one of ten templates and click **New from template**. Give the level a permanent lowercase, hyphenated ID and choose its chapter.
2. Select or drag a palette item onto the canvas. Region, secret, wall and tile tools accept drag rectangles. Pan with the pan tool, use the zoom buttons, and toggle snapping. Coordinates are world pixels, measured from each entity's center. Camera bounds use their top-left corner. The shared ground is at y=341.
3. Give items, checkpoints and interaction zones stable IDs in **Entity properties**. Shift-click or box-select a group to move, duplicate, copy or delete it. Choose the background asset. Place a boss to edit its range and health. Use **Full level definition** to edit map size, metadata, packs, rewards and par-time.
4. Add objectives and edit their definitions. Independent goals run in parallel. Use `after` for prerequisites, `anyOf` for alternative branches, `requiresFlag` for a dialogue or script decision, and `steps` on a sequence for ordered goal completions. Put the required final goal IDs in **Completion conditions**. Leave optional goals outside that list and use `hidden` for secret goals. Set `goalCount` to zero unless the bell also requires a collection count.
5. Choose dialogue and event packs. Use **Add dialogue trigger** on a region or entity, then edit **Dialogue and events**. Each trigger fires once. Conditions use stable entity or objective IDs, seconds for timers, battery units for resource thresholds, and a probability from 0 to 1 for seeded random events. Choices use `choice-0`, `choice-1` and so on. Rules run in pack order followed by level order.
6. Click **Playtest** to load the draft in the real Phaser scene. Browser Back returns to the studio. The draft autosaves locally and the playtest has a separate in-memory campaign save. **Validate** checks schemas, references, coordinates, checkpoint hazards and obvious enclosed interactions. Play the route to check jumping, moving platforms and enemy timing.
7. **Save level JSON** exports a single definition. **Export pack** produces a versioned pack containing the current level and any other imported levels. **Import JSON / pack** restores either format. The level library at `/?library=1` lists published chapters and unlock conditions.
8. Register a new pack with `npm run content:register -- path/to/level.pack.json`. This validates the complete candidate registry, adds each level to its declared chapter, and writes its source JSON. Existing IDs are protected. To revise a published level, edit its JSON and bump its version in both the level and registry entry. Retain entity, objective and trigger IDs across compatible updates.
9. Run `npm run content:validate`, `npm test`, `npm run build` and `npm run test:e2e` (`PLAYWRIGHT_CHANNEL=msedge` selects installed Edge). Publish the contents of `dist/` together. Each selected level loads its own JSON, background and character art. Offline play requires the corresponding bundle to have been cached.

## Example encounter

The refund counter in `public/content/levels/refund-counter.json` places Bro.exe beside an interaction zone. Its rule plays the selected dialogue-pack line, animates the player and advances the dialogue objective. The exit reads that objective. The route needs no scene-specific code.

## Content contracts

- `src/content/registry.json` owns chapters, tracks, dependencies, releases, availability, localized metadata and versioned content references. Add a chapter here and reference its stable ID in level files. The compiler checks both sides of every chapter-to-level relationship. Premium entries are metadata for future entitlement integration.
- `level.schema.json` and `manifest.schema.json` define the accepted documents. Actions are dispatched from a fixed registry. A script may toggle staged enemies or props, move platforms, set flags, grant objective progress, play dialogue, pan the camera, change music and apply other declared actions. Stage a dormant object by giving it `dormant: true`; target its ID with `spawn`. A door action takes 1 for locked and 0 for unlocked.
- `survive` counts active gameplay seconds. A resource objective uses `threshold` for the minimum battery and `count` for consecutive seconds. An undetected objective ends at its target region. Return to the spawn to retry after detection. Place an escort NPC near the starting route and assign its entity ID as the escort goal target.
- Saves migrate legacy campaign positions to stable level IDs and retain item, objective and trigger progress. Keep IDs stable when moving an entity. Removed checkpoints fall back to the level spawn. Quest rewards and cleared levels are recorded separately from the current run.
- `compatibleRemote` checks future HTTPS registry responses against the manifest schema and compatibility version. Published gameplay currently reads same-origin bundles. Author and browser tests include an extra level absent from the shipping registry.



## School Is Not Normal

Open `/?track=school` to resume the chapter or choose a route from `/?library=1`. Its stable chapter ID is `school-is-not-normal`. Each route has its own JSON definition and save entry. Add or reorder routes in the chapter registry without renumbering IDs.

Author ordered breakers and other interactions with the existing objective prerequisites. A switch with `prompt` and `choices` opens a choice panel. Reference answers as `<entity-id>-<zero-based-index>` in a choice rule. Optional localized dialogue variants use `hindi` and `edgy`. The school scenery renderer reads room tags in `mechanics`. Rankings use the authored par time and active play time saved at checkpoints.


## College Is Cursed

Clear School Is Not Normal to open `/?track=college`. The ten college levels have separate IDs and definitions. The progress record saves chapter clears by stable ID, so inserting new levels does not revoke an earned unlock.

On selected levels, set `attendance.initial`, the three descending `attendance.thresholds`, the ghost enemy ID and safe region IDs. Use `attendance` actions for token rewards and penalties. `haunt` brings the Ghost into the scene, remembers prior encounters and can grant temporary assistance with value 2. Safe regions and recovery windows pause pursuit. Hostel light changes respect the Reduce flashes setting.


## Life.exe Has Crashed and Reality Corrupted

Clear College to unlock Life.exe Has Crashed, then clear Life to unlock Reality Corrupted. The finished chapter screen links to the next unlocked track. Disabled registry entries reserve expansion IDs and stay hidden in the library.

Use `bossPhases` to assemble recurring encounter patterns. Each phase names an existing switch objective, a warning lead time, attack interval and optional vulnerability window. Its pattern can use the same actions as other rules. Use objective rules for checkpoints, music changes, recovery, dialogue and victory. Reloading a checkpoint reconstructs the phase from completed objective IDs.

The final track uses the existing voiced cinematic director. Choose Soft or Off under Jumpscares. Reduce flashes separately to suppress the notification flicker.


## Comedy packs

Place a version 1 JSON pack in `src/content/comedy/packs`. Keep event IDs unique across packs and give every referenced dialogue line a clean variant. `pack.schema.json` defines supported categories, effects, timing and context conditions. Build validation checks packs, character artwork and authored event references.

Use a `comedy` action with the event ID as its target for a scripted gag. The level studio previews profiles and scare settings, exports dialogue edits, and simulates the selected seed. Its in-level test uses the normal scheduler and scene controls. Players can turn off random comedy for speedruns. Scripted jokes and required objectives still work.
