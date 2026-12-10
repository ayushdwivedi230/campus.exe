import type { Appearance } from "../actors/appearance";
import { characterPath } from "./character-path";
const choices = {
  hair: [
    ["messy", "Messy"],
    ["side-part", "Side part"],
  ],
  skin: [
    ["reference", "Reference"],
    ["warm", "Warm"],
    ["deep", "Deep"],
  ],
  outfit: [
    ["uniform", "Uniform"],
    ["hoodie", "Hoodie"],
    ["casual", "Casual"],
  ],
  palette: [
    ["campus", "Campus blue"],
    ["mint", "Mint"],
    ["berry", "Berry"],
  ],
  backpack: [
    ["none", "None"],
    ["patch", "Patch"],
    ["pins", "Pins"],
  ],
} as const;
export function WardrobeControls({
  appearance,
  change,
}: {
  appearance: Appearance;
  change: (appearance: Appearance) => void;
}) {
  return (
    <details className="volume-controls wardrobe">
      <summary>Backbencher appearance</summary>
      <img
        src={characterPath(
          appearance.hair === "messy" ? "backbencher" : "campus-student",
          "portrait",
        )}
        alt="Selected hairstyle"
      />
      {(Object.keys(choices) as (keyof Appearance)[]).map((part) => (
        <label key={part}>
          {part}
          <select
            value={appearance[part]}
            onChange={(e) => change({ ...appearance, [part]: e.target.value })}
          >
            {choices[part].map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ))}
    </details>
  );
}
