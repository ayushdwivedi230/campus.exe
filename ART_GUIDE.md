# Campus.exe art direction

Campus.exe is an inked cartoon about an ordinary campus behaving badly. Use crooked framing, small expressive figures and practical details such as stitched uniforms, door numbers, dog-eared notebooks, and register paper.

| Role | Color |
| --- | --- |
| Ink and deep shadow | `#191122` |
| Register paper and readable labels | `#FFF0CE` |
| Supernatural light and active controls | `#9CEEC7` |
| Practical lamps and warnings | `#F6BA7E` |
| Midground wood and cloth | `#62455D` |

- Keep foreground silhouettes bold. Use heavier ink around playable figures and lighter, lower-contrast washes behind them. Anchor hazards to the floor line and give jump landings an uncluttered edge.
- Preserve the roster's oversized heads and small bodies. Draw brows and mouths clearly enough to read at the gameplay scale. Squash on landing and stretch briefly in the air without changing collision geometry.
- Use amber pools for lamps, mint for Ghost light, and a subdued value range for background layers. The camera may move distant art more slowly than platforms. Graphics Low reduces parallax and cinematic particles.
- Set titles in heavy system lettering and compact readouts in system monospace. Use ink borders on paper for controls. Reserve glitches for the Ghost, signs, and authored transitions. Replay and skip stay visible and accessible.
- Use cropped chapter vignettes on the map so each track still feels like one world. School uses plum and lantern light, College adds teal and brass, Life shifts toward apricot and dusk, and Reality uses mint terminal light over violet.

## Asset provenance

| Workspace asset | Source and processing |
| --- | --- |
| `public/art/title-hall.webp` | Original corridor illustration generated for this project with built-in ImageGen and converted to WebP with FFmpeg. |
| `public/art/field-{school,college,life,reality}.webp` | Four environments cropped from one ImageGen texture atlas and resized with FFmpeg. |
| `public/art/campus-mark.webp`, `campus-icon.png` | Existing Attendance Ghost portrait from the user-supplied roster, fitted to the title palette. |
| `public/art/campus-social.jpg`, `campus-cover.jpg` | Original corridor art, project wordmark and supplied Ghost sprite composited with FFmpeg. Sizes are 1200×630 and 600×900. |
| Roster portraits and sprites | Cut from the supplied Campus.exe reference sheet. See `CHARACTER-ART.md` for pose and extraction details. |
| Sound and dialogue | Project synthesis and local placeholder voice clips. See `AUDIO-COVERAGE.md` and `tools/voice-manifest.json` for individual provenance. |

The character reference was supplied by the project owner. Confirm reference artwork and placeholder voice distribution rights before a commercial release. The new environment prompts use no third-party branding or franchise art.

### Environmental prompts used with built-in ImageGen

**Title corridor.** Original hand-inked 2D indie platformer key art for Campus.exe in landscape 3:2. Night-time Indian school corridor with chalkboard notices, deserted lockers, a wall clock, scattered register pages, pale mint supernatural portal light and amber lamps. Eggplant ink, visible linework, graphic washes and subtle grain. Quiet left side for the title, with room for character cutouts on the right. No characters, text, logos or interface.

**Field atlas.** One landscape 3:2 texture atlas in four equal quadrants with no gutters. A hand-inked school corridor, college library-canteen arcade, student bedroom with a city skyline, and violet computer dimension. Thick outlines, soft color wash and a shared eggplant shadow palette. Each scene has a clear dark floor and room for the actors. No characters, text or interface.
