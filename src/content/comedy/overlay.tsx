import { characterPath } from "../../game/characters";
import type { ComedyCue } from "./model";
import "./overlay.css";

export function ComedyOverlay({
  cue,
  respond,
}: {
  cue: ComedyCue;
  respond?: () => void;
}) {
  const dramatic = cue.effect === "scare" && cue.mode === "full";
  return (
    <aside
      className={
        "comedy-card" +
        (dramatic ? " comedy-scare comedy-" + (cue.entrance ?? "right") : "") +
        (cue.effect === "spotlight" && cue.mode === "full"
          ? " comedy-spotlight"
          : "")
      }
      aria-label="Comedy event"
    >
      {cue.portrait && (cue.effect !== "scare" || cue.mode !== "off") && (
        <img src={characterPath(cue.portrait, "sprite")} alt="" />
      )}
      <div role="status">
        <strong>{cue.title}</strong>
        <p>
          {cue.speaker && cue.speaker + ": "}
          {cue.text}
        </p>
      </div>
      {cue.prompt && respond && <button onClick={respond}>{cue.prompt}</button>}
    </aside>
  );
}
