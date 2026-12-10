# Campus.exe audio coverage

## Current campaign

| Chapter | Score and ambience | Dialogue and events |
| --- | --- | --- |
| Attendance anomaly | Minor-key classroom cue with a threat layer. Fans, muffled chatter, whispers, printer and distant bell zones. | Backbencher intro, Attendance Ghost scare, locker exchange, checkpoint pool and Tutorial Casualty reaction. |
| The last samosa | Fast canteen motif with chase percussion. Crowds, utensils and traffic zones. | Bro.exe and narrator banter, falling-object exchange, Samosa Goblin reaction and checkpoint line. |
| The final bell | Low-tempo principal motif with a boss intensity layer. Fans, muffled typing and bell zones. | Principal, bureaucratic bell attacks, Academic Comeback reaction, checkpoint pool and the voiced 74.99% ending. |

The mixer includes synthesized footsteps for five surface definitions, movement and landing, item pickup and throw, doors and lockers, switches, damage, stun, breakage, checkpoint, achievement, UI and cinematic cues. The tracks and environmental effects are original procedural audio in `src/audio/synthesis.ts` and `src/audio/mixer.ts`. They use no commercial music or external recordings.

## Voice assets and rights

The catalog contains 47 generated MP3 clips and 13 voice profiles. Every catalog entry has a clip and a manifest record. Windows SAPI provides the temporary base performance. Rate, pitch and effects distinguish the voices. The profiles for Professor Teleport, PT Sir, The Topper, Mom Bot 3000, HOD, Procrastination Demon and Overthinking Monster have audition clips for future content. Those characters have no encounters in the current three chapters.

Natural Indian/Hinglish performances and commercial clearance for the temporary speech assets are outstanding. The provider, input hash and status for each asset appear in `tools/voice-manifest.json`. There were no paid calls. Subtitles follow actual clip playback with approximate progress highlighting. The portrait responds to amplitude. Production phoneme- or word-aligned timing data is unavailable.

## Authoring and verification

- `npm run audio:generate` generates new or changed clips. Add `-- --character ghost`, `-- --chapter 3`, `-- --language hinglish`, `-- --humor clean` or `-- --missing` to filter.
- `npm run audio:validate` reports missing assets and manifest entries. `npm run audio:generate -- --estimate --price-per-1000 0.25` computes estimated cost using the provided rate. `npm run audio:generate -- --preview present` prints the local asset path.
- Local authoring uses PowerShell, SAPI and FFmpeg. To connect another provider, set `CAMPUS_VOICE_PROVIDER` to an adapter executable that reads an array of jobs as JSON over stdin and writes a WAV to each job’s `output` path. Each job includes dialogue ID, speaker, role, spoken text, language, humor profile and production settings. External execution also requires the provider name and rights metadata and an explicit `--allow-paid` flag. Provider-specific authentication belongs in the adapter environment.
- Open `/audio-editor.html` in the Vite dev server to audition lines and chapter music, preview the ending cue order and validate chapter files. Add future chapter audio in `src/levels/campaign.ts` and stable line IDs in `src/audio/catalog.json`.
- Production loads voice assets by chapter or as needed. Use **Download dialogue for offline play** in Settings to cache the entire catalog. Music and gameplay FX synthesize locally.

