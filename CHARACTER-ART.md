# Campus.exe character art

The source is the supplied 768 × 1376 roster image. The import keeps eleven separate transparent PNG cutouts, including the unlabeled pointing student under the Backbencher. Each character directory contains a full-body cutout and two portrait states. The Backbencher, Attendance Ghost, Bro.exe, Principal and Samosa Goblin also have lossless WebP pose atlases. The assignment enemy uses the reference ghost’s loose attendance sheet as its visual.

Use `python tools/import-character-reference.py <reference.png>` with Pillow and NumPy to rebuild the assets. Phaser loads character atlases as chapters open. Voice portraits react to playback amplitude. The stage art follows the gameplay body, and the character’s original collision dimensions remain the authority for movement and attacks.

## Additional authored animation sheets

The reference provides one full-body pose per character and an alternate pointing student. The in-game motion uses that artwork with cutout deformation. For hand-drawn acting, supply matching three-quarter side-view cels against transparency. Keep the feet on a shared baseline and retain the costumes and proportions.

| Character | Additional sheets needed |
| --- | --- |
| Backbencher | 8 walk, 8 run, 8 panic-run, 6 jump and landing cels, 4 hit and tumble cels, 6 victory cels, a blink pair, and neutral, smile, laugh, shout and scream face overlays. |
| Attendance Ghost | 6 float and fabric cels, 4 materialize, 6 camera-lunge, 6 dissolve, and closed, whisper, laugh and scream mouth overlays. Provide the percentage glyphs and glow as separate effect layers. |
| Principal | 8 heavy walk, 6 stride and stop, 6 bell windup and ring, 4 hit, 6 defeat, and restrained, furious and shouting face overlays. Provide the bell and its shadow as separate props. |
| Bro.exe | 8 walk, 8 run, 6 boast and finger-point, 6 nervous-laugh and recoil, and 6 victory cels, plus a blink pair and three mouth overlays. |
| Samosa Goblin | 8 scamper, 4 dodge, 5 laugh and 5 caught-and-tumble cels. Separate the snack prop for hand placement. |
| Pointing student, Professor, PT Sir, Topper, Mom Bot and Procrastination Demon | For future gameplay, each needs a 6-frame idle or hover, 8-frame locomotion cycle, 4-frame reaction and speaking mouth overlays. The reference cutouts and portraits are already available. |


Principal and Samosa atlases load on chapter entry. The existing offline download option also retrieves these atlases for uninterrupted offline progression.
