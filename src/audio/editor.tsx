import { useState } from "react";
import { createRoot } from "react-dom/client";
import { levels,levelIds,loadLevel } from "../levels/campaign";
import { lines, voices, type VoiceId } from "./content";
import { Mixer } from "./mixer";
import manifest from "../../tools/voice-manifest.json";
import "../style.css";

const ids = Object.keys(lines) as VoiceId[];
const mixer = new Mixer();
function Editor() {
  const [chapter, setChapter] = useState(0);
  const [speaker, setSpeaker] = useState("");
  const [id, setId] = useState<VoiceId>("slip-intro");
  const [status, setStatus] = useState("");
  const [intensity, setIntensity] = useState(0.2);
  const level = levels[chapter],
    selection = lines[id],
    record = manifest.assets[id];
  const matches = ids.filter(
    (key) =>
      (lines[key].chapter === chapter || lines[key].chapter === null) &&
      (!speaker || lines[key].role === speaker),
  );
  async function validate() {
    setStatus("Checking assets…");
    const missing = await Promise.all(
      matches.map(async (key) => {
        try {
          const response = await fetch("/" + manifest.assets[key].file, {
            method: "HEAD",
          });
          return response.ok &&
            response.headers.get("content-type")?.includes("audio")
            ? null
            : key;
        } catch {
          return key;
        }
      }),
    );
    setStatus(
      missing.some(Boolean)
        ? "Missing: " + missing.filter(Boolean).join(", ")
        : matches.length + " audio assets available.",
    );
  }
  return (
    <>
      <h1>Audio editor</h1>
      <p>Preview chapter scoring, dialogue, and the ordered ending cues.</p>
      <section className="info">
        <article>
          <h2>Chapter score</h2>
          <select
            aria-label="Chapter"
            value={chapter}
            onChange={(e) => {
              const chapter = Number(e.target.value);
              setChapter(chapter);
              setSpeaker("");
              setStatus("");
              const clip = ids.find((key) => lines[key].chapter === chapter);
              if (clip) setId(clip);
              if (mixer.ctx) mixer.load(levels[chapter].audio);
            }}
          >
            {levels.map((l, index) => (
              <option value={index} key={l.name}>
                {l.name}
              </option>
            ))}
          </select>
          <p>
            {level.audio?.theme.bpm} BPM ·{" "}
            {level.audio?.zones.map((zone) => zone.sound).join(", ")}
          </p>
          <button
            onClick={() => {
              mixer.unlock();
              mixer.load(level.audio);
              mixer.world({ x: 450, intensity, hidden: false });
            }}
          >
            Preview score
          </button>
          <button onClick={() => mixer.music()}>Stop score</button>
          <label>
            Intensity{" "}
            <input
              type="range"
              min="0"
              max="1"
              step=".01"
              value={intensity}
              onChange={(e) => {
                const value = Number(e.target.value);
                setIntensity(value);
                mixer.world({ x: 450, intensity: value, hidden: false });
              }}
            />
          </label>
        </article>
        <article>
          <h2>Voice library</h2>
          <select
            aria-label="Character filter"
            value={speaker}
            onChange={(e) => {
              const filter = e.target.value;
              setSpeaker(filter);
              const clip = ids.find(
                (key) =>
                  (lines[key].chapter === chapter ||
                    lines[key].chapter === null) &&
                  (!filter || lines[key].role === filter),
              );
              if (clip) setId(clip);
            }}
          >
            <option value="">All characters</option>
            {Object.entries(voices).map(([key, [name]]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="Dialogue clip"
            value={id}
            onChange={(e) => setId(e.target.value as VoiceId)}
          >
            {matches.map((key) => (
              <option key={key}>{key}</option>
            ))}
          </select>
          <p>{selection.subtitle}</p>
          <audio key={id} src={"/" + record.file} controls preload="metadata" />
          <p>
            {record.provider} ·{" "}
            {record.temporary ? "Temporary" : "Licensed provider asset"}
          </p>
          <button onClick={() => void validate()}>
            Validate chapter assets
          </button>
          <p role="status">{status}</p>
        </article>
      </section>
      <h2>Ending timeline</h2>
      <ol>
        {ids
          .filter((key) => key.startsWith("ending-"))
          .map((key) => (
            <li key={key}>
              <button
                onClick={() => {
                  setChapter(2);
                  setSpeaker("");
                  setId(key);
                }}
              >
                {key}
              </button>{" "}
              {lines[key].subtitle}
            </li>
          ))}
      </ol>
    </>
  );
}
const root=createRoot(document.getElementById("editor")!);void Promise.all(levelIds.map((_,i)=>loadLevel(i))).then(()=>root.render(<Editor/>)).catch(e=>root.render(String(e)));
