import { useState } from "react";
import type { DocumentLevel } from "../types";
import {
  ComedyScheduler,
  resolveLine,
  type ComedyContext,
  type ComedyLine,
  type Humor,
} from "./model";
import { comedyEvents, packProblems, packs } from "./packs";
import { ComedyOverlay } from "./overlay";

export function ComedyWorkbench({
  document,
  testEvent,
}: {
  document: DocumentLevel;
  testEvent: (id: string, seed: number) => void;
}) {
  const [id, setId] = useState(comedyEvents[0].event.id),
    [humor, setHumor] = useState<Humor>("clean"),
    [seed, setSeed] = useState(document.seed);
  const [mode, setMode] = useState<"full" | "soft" | "off">("full"),
    [show, setShow] = useState(false),
    [report, setReport] = useState(""),
    [edits, setEdits] = useState<Record<string, ComedyLine>>({});
  const { event, line } = comedyEvents.find((e) => e.event.id === id)!;
  const draft = edits[id] ?? line;
  const simulate = () => {
    const context: ComedyContext = {
      level: document.id,
      chapter: document.chapter,
      difficulty: document.difficulty,
      objective: document.objectives.find((g) => !g.optional)?.id ?? "",
      progress: 50,
      health: 3,
      attendance: document.attendance?.initial,
      failures: 0,
      idle: 0,
      enemyDistance: 600,
      humor,
      jumpscares: mode,
      reduced: mode !== "full",
      busy: false,
    };
    const scheduler = new ComedyScheduler(
      comedyEvents.map((e) => e.event),
      seed,
    );
    const rows: string[] = [];
    for (let t = 0; t < 180000; t += 1000) {
      const e = scheduler.pick(t, context);
      if (e) rows.push(t / 1000 + "s · " + e.id);
    }
    setReport(
      rows.length +
        " events in 3 minutes, seed " +
        seed +
        "\n" +
        rows.join("\n"),
    );
  };
  return (
    <details>
      <summary>Comedy director</summary>
      <label>
        Event
        <select
          aria-label="Event"
          value={id}
          onChange={(e) => {
            setId(e.target.value);
            setShow(false);
          }}
        >
          {comedyEvents.map(({ event: e }) => (
            <option value={e.id} key={e.id}>
              {e.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Humor
        <select
          aria-label="Humor"
          value={humor}
          onChange={(e) => setHumor(e.target.value as Humor)}
        >
          <option value="clean">Clean Bakchodi</option>
          <option value="hostel">Hostel Mode</option>
          <option value="streamer">Streamer Mode</option>
        </select>
      </label>
      <label>
        Jumpscare preview
        <select
          aria-label="Jumpscare preview"
          value={mode}
          onChange={(e) => setMode(e.target.value as typeof mode)}
        >
          <option value="full">Full</option>
          <option value="soft">Reduced</option>
          <option value="off">Off</option>
        </select>
      </label>
      <label>
        Comedy seed
        <input
          type="number"
          value={seed}
          onChange={(e) => setSeed(Number(e.target.value))}
        />
      </label>
      <label>
        Dialogue draft
        <textarea
          value={draft[humor] ?? ""}
          placeholder={draft.clean}
          onChange={(e) =>
            setEdits({ ...edits, [id]: { ...draft, [humor]: e.target.value } })
          }
        />
      </label>
      <button onClick={() => setShow(!show)}>Preview comedy event</button>
      <button onClick={() => testEvent(id, seed)}>Test in this level</button>
      <button onClick={simulate}>Simulate frequency</button>
      <button
        onClick={() => {
          const source = packs.find((pack) =>
            pack.events.some((e) => e.id === id),
          )!;
          const dialogue = { ...source.dialogue };
          for (const e of source.events)
            if (edits[e.id]) dialogue[e.line] = edits[e.id];
          const pack = { ...source, dialogue },
            errors = packProblems(pack);
          if (errors.length) {
            setReport(errors.join("\n"));
            return;
          }
          const url = URL.createObjectURL(
            new Blob([JSON.stringify(pack, null, 2)], {
              type: "application/json",
            }),
          );
          const link = window.document.createElement("a");
          link.href = url;
          link.download = pack.id + ".json";
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }}
      >
        Export edited pack
      </button>
      {show && (
        <div style={{ position: "relative", minHeight: 180 }}>
          <ComedyOverlay
            cue={{ ...event, text: resolveLine(draft, humor), mode }}
          />
        </div>
      )}
      {report && <pre role="status">{report}</pre>}
    </details>
  );
}
