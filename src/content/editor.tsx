import { ComedyWorkbench } from "./comedy/workbench";
import { useEffect, useRef, useState } from "react";
import registry from "./registry.json";
import { checked, problems } from "./validation";
import { goalTypes, kinds, piece, template, templates } from "./templates";
import { contains, type DocumentLevel, type Entity, type Kind } from "./types";
import "./editor.css";
const colors: Partial<Record<Kind, string>> = {
  spawn: "#74edc6",
  exit: "#f7be70",
  checkpoint: "#add6ff",
  region: "#9f87fc",
  secret: "#d49aaa",
  enemy: "#f78484",
  boss: "#fc4856",
  npc: "#81c1ff",
  item: "#ffe584",
  switch: "#ffc490",
};
function saveFile(file: string, data: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
function JsonField({
  name,
  value,
  apply,
}: {
  name: string;
  value: unknown;
  apply: (v: unknown) => void;
}) {
  const [text, set] = useState(""),
    [error, err] = useState("");
  const encoded = JSON.stringify(value, null, 2);
  useEffect(() => {
    set(encoded ?? "");
    err("");
  }, [encoded]);
  return (
    <details>
      <summary>{name}</summary>
      <textarea
        aria-label={name}
        value={text}
        onChange={(e) => set(e.target.value)}
      />
      <button
        onClick={() => {
          try {
            apply(JSON.parse(text));
            err("");
          } catch (e) {
            err(String(e));
          }
        }}
      >
        Apply {name.toLowerCase()}
      </button>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
const initial = () => {
  try {
    return checked(JSON.parse(localStorage.getItem("campus.editor") ?? "null"));
  } catch {
    return template("platforming");
  }
};
export function Editor() {
  const [d, set] = useState(initial),
    [sel, select] = useState<string[]>([]),
    [tool, pick] = useState<Kind | "select" | "pan">("select"),
    [zoom, scale] = useState(0.75),
    [pan, scroll] = useState({ x: 0, y: 0 }),
    [snap, grid] = useState(true),
    [layer, layers] = useState(true),
    [mode, preset] = useState(templates[0]),
    [msg, say] = useState(""),
    [pack, setPack] = useState<DocumentLevel[]>([]),
    [goalType, goalKind] = useState("reach");
  const canvas = useRef<HTMLCanvasElement>(null),
    upload = useRef<HTMLInputElement>(null),
    undo = useRef<DocumentLevel[]>([]),
    redo = useRef<DocumentLevel[]>([]),
    clip = useRef<Entity[]>([]),
    image = useRef<HTMLImageElement | null>(null),
    [paint, repaint] = useState(0);
  const gesture = useRef<{
    x: number;
    y: number;
    ox: number;
    oy: number;
    ids: string[];
    kind: string;
    start: DocumentLevel;
    current?: { x: number; y: number };
  } | null>(null);
  const change = (next: DocumentLevel) => {
    undo.current.push(d);
    if (undo.current.length > 80) undo.current.shift();
    redo.current = [];
    set(next);
    say("");
  };
  const history = (back: boolean) => {
    const from = back ? undo : redo,
      to = back ? redo : undo,
      n = from.current.pop();
    if (n) {
      to.current.push(d);
      set(n);
      select([]);
    }
  };
  useEffect(() => {
    localStorage.setItem("campus.editor", JSON.stringify(d));
  }, [d]);
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      image.current = img;
      repaint((n) => n + 1);
    };
    img.src =
      "./art/" +
      (registry.assetBundles.find((b) => b.id === d.assetBundle)?.background ??
        "campus") +
      ".png";
    return () => {
      img.onload = null;
    };
  }, [d.assetBundle]);
  const at = (x: number, y: number) => ({
    x: (x - pan.x) / zoom,
    y: (y - pan.y) / zoom,
  });
  const quant = (n: number) => (snap ? Math.round(n / 16) * 16 : Math.round(n));
  const update = (partial: Partial<DocumentLevel>) =>
    change({ ...d, ...partial });
  const selected = d.entities.filter((e) => sel.includes(e.id)),
    one = selected[0];
  const fresh = (name: string, arr: Entity[]) => {
    let i = 1;
    while (arr.some((e) => e.id === name + "-" + i)) i++;
    return name + "-" + i;
  };
  function place(kind: Kind, x: number, y: number) {
    const e = piece(kind, quant(x), quant(y), fresh(kind, d.entities));
    update({ entities: [...d.entities, e] });
    select([e.id]);
    return e;
  }
  function paste(items: Entity[]) {
    const list = [...d.entities],
      ids = [];
    for (const old of items) {
      const e = {
        ...old,
        id: fresh(old.kind, list),
        x: old.x + 16,
        y: old.y + 16,
      };
      list.push(e);
      ids.push(e.id);
    }
    update({ entities: list });
    select(ids);
  }
  const remove = () => {
    update({ entities: d.entities.filter((e) => !sel.includes(e.id)) });
    select([]);
  };
  useEffect(() => {
    const c = canvas.current!;
    const draw = () => {
      const ctx = c.getContext("2d")!,
        w = c.clientWidth,
        h = c.clientHeight,
        ratio = devicePixelRatio || 1;
      c.width = w * ratio;
      c.height = h * ratio;
      ctx.scale(ratio, ratio);
      ctx.fillStyle = "#111521";
      ctx.fillRect(0, 0, w, h);
      ctx.translate(pan.x, pan.y);
      ctx.scale(zoom, zoom);
      ctx.fillStyle = "#222a38";
      ctx.fillRect(0, 0, d.width, d.height);
      if (layer && image.current) {
        ctx.globalAlpha = 0.48;
        const im = image.current;
        for (let x = 0; x < d.width; x += im.width)
          ctx.drawImage(im, x, 0, im.width, d.height);
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = "#8498a633";
      ctx.lineWidth = 1 / zoom;
      ctx.beginPath();
      for (let x = 0; x <= d.width; x += 16) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, d.height);
      }
      for (let y = 0; y <= d.height; y += 16) {
        ctx.moveTo(0, y);
        ctx.lineTo(d.width, y);
      }
      ctx.stroke();
      ctx.strokeStyle = "#7cb9ac";
      ctx.strokeRect(d.camera.x, d.camera.y, d.camera.width, d.camera.height);
      ctx.fillStyle = "#9ac7ac88";
      ctx.fillRect(0, 341, d.width, 3);
      ctx.font = "bold 13px monospace";
      for (const e of d.entities) {
        const x = e.x - e.width / 2,
          y = e.y - e.height / 2,
          color = colors[e.kind] ?? "#afc1cc";
        ctx.fillStyle = color + "65";
        ctx.fillRect(x, y, e.width, e.height);
        ctx.strokeStyle = sel.includes(e.id) ? "white" : color;
        ctx.lineWidth = (sel.includes(e.id) ? 3 : 1) / zoom;
        ctx.strokeRect(x, y, e.width, e.height);
        ctx.fillStyle = "#fff";
        ctx.fillText(e.id, x, y - 4);
      }
      const g = gesture.current;
      if (g?.kind === "box" && g.current) {
        ctx.strokeStyle = "#fff";
        ctx.strokeRect(g.x, g.y, g.current.x - g.x, g.current.y - g.y);
      }
    };
    draw();
    const obs = new ResizeObserver(draw);
    obs.observe(c);
    return () => obs.disconnect();
  }, [d, sel, zoom, pan, layer, paint]);
  const point = (ev: { clientX: number; clientY: number }) => {
    const r = canvas.current!.getBoundingClientRect();
    return at(ev.clientX - r.left, ev.clientY - r.top);
  };
  const preview = () => {
    const errors = problems(d);
    if (errors.length) return say(errors.join("\n"));
    sessionStorage.setItem("campus.playtest", JSON.stringify(d));
    location.assign("?playtest=1");
  };
  const check = () => {
    const errors = problems(d);
    say(
      errors.length
        ? errors.join("\n")
        : "Valid level · " + d.entities.length + " entities",
    );
    return !errors.length;
  };
  return (
    <main className="studio">
      <header>
        <div>
          <small>CAMPUS.EXE / INTERNAL TOOLS</small>
          <h1>Level studio</h1>
        </div>
        <button onClick={() => check()}>Validate</button>
        <button className="launch" onClick={preview}>
          ▶ Playtest
        </button>
      </header>
      <nav>
        <select
          aria-label="Template"
          value={mode}
          onChange={(e) => preset(e.target.value)}
        >
          {templates.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <button
          onClick={() => {
            change(template(mode));
            select([]);
          }}
        >
          New from template
        </button>
        <select
          aria-label="Registered level"
          defaultValue=""
          onChange={async (e) => {
            const id = e.target.value;
            if (id)
              try {
                change(
                  checked(
                    await fetch("./content/levels/" + id + ".json").then((r) =>
                      r.json(),
                    ),
                  ),
                );
                select([]);
              } catch (e) {
                say(String(e));
              }
          }}
        >
          <option value="">Open registered level</option>
          {registry.levels.map((l) => (
            <option key={l.id}>{l.id}</option>
          ))}
        </select>
        <button onClick={() => history(true)}>Undo</button>
        <button onClick={() => history(false)}>Redo</button>
        <button onClick={() => upload.current?.click()}>
          Import JSON / pack
        </button>
        <input
          hidden
          type="file"
          ref={upload}
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f)
              try {
                const raw = JSON.parse(await f.text()),
                  docs: DocumentLevel[] = raw.levels
                    ? raw.version === "1.0.0"
                      ? raw.levels.map(checked)
                      : []
                    : [checked(raw)];
                if (
                  !docs.length ||
                  new Set(docs.map((v) => v.id)).size !== docs.length
                )
                  throw Error("Empty, duplicate or incompatible level pack");
                setPack(docs.slice(1));
                change(docs[0]);
                select([]);
              } catch (e) {
                say(String(e));
              }
          }}
        />
        <button onClick={() => check() && saveFile(d.id + ".json", d)}>
          Save level JSON
        </button>
        <button
          onClick={() =>
            check() &&
            saveFile(d.id + ".pack.json", {
              version: "1.0.0",
              levels: [d, ...pack.filter((p) => p.id !== d.id)],
            })
          }
        >
          Export pack
        </button>
        {pack.length > 0 && (
          <select
            aria-label="Other pack levels"
            value=""
            onChange={(e) => {
              const other = pack.find((p) => p.id === e.target.value);
              if (other) {
                setPack([...pack.filter((p) => p !== other), d]);
                change(other);
              }
            }}
          >
            <option value="">Switch pack level</option>
            {pack.map((p) => (
              <option key={p.id}>{p.id}</option>
            ))}
          </select>
        )}
      </nav>
      <section className="workbench">
        <aside>
          <h2>Entity palette</h2>
          {(["select", "pan", ...kinds] as const).map((k) => (
            <button
              key={k}
              aria-pressed={k === tool}
              draggable={k !== "pan" && k !== "select"}
              onDragStart={(e) => e.dataTransfer.setData("text/plain", k)}
              onClick={() => pick(k)}
            >
              {k}
            </button>
          ))}
        </aside>
        <article>
          <div className="viewbar">
            <strong>{d.title}</strong>
            <button onClick={() => scale(Math.max(0.2, zoom - 0.15))}>−</button>
            <span>{Math.round(zoom * 100)}%</span>
            <button onClick={() => scale(Math.min(3, zoom + 0.15))}>+</button>
            <label>
              <input
                type="checkbox"
                checked={snap}
                onChange={(e) => grid(e.target.checked)}
              />{" "}
              Snap
            </label>
            <label>
              <input
                type="checkbox"
                checked={layer}
                onChange={(e) => layers(e.target.checked)}
              />{" "}
              Backdrop
            </label>
          </div>
          <canvas
            ref={canvas}
            aria-label="Level canvas"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const k = e.dataTransfer.getData("text/plain") as Kind,
                p = point(e);
              if (kinds.includes(k)) place(k, p.x, p.y);
            }}
            onPointerDown={(e) => {
              const p = point(e);
              e.currentTarget.setPointerCapture(e.pointerId);
              let ids = sel,
                kind = "move";
              if (tool === "pan" || e.button === 1) kind = "pan";
              else if (tool !== "select") {
                const n = place(tool, p.x, p.y);
                ids = [n.id];
                kind = ["region", "secret", "tile", "wall"].includes(tool)
                  ? "size"
                  : "placed";
              } else {
                const hit = [...d.entities]
                  .reverse()
                  .find((v) => contains(v, p.x, p.y));
                if (hit) {
                  ids = e.shiftKey
                    ? [...new Set([...sel, hit.id])]
                    : sel.includes(hit.id)
                      ? sel
                      : [hit.id];
                  select(ids);
                } else {
                  kind = "box";
                  if (!e.shiftKey) {
                    ids = [];
                    select([]);
                  }
                }
              }
              gesture.current = {
                ...p,
                ox: e.clientX,
                oy: e.clientY,
                ids,
                kind,
                start: d,
              };
            }}
            onPointerMove={(e) => {
              const g = gesture.current;
              if (!g) return;
              const p = point(e);
              if (g.kind === "pan") {
                const dx = e.clientX - g.ox,
                  dy = e.clientY - g.oy;
                scroll((v) => ({ x: v.x + dx, y: v.y + dy }));
                g.ox = e.clientX;
                g.oy = e.clientY;
                return;
              }
              g.current = p;
              repaint((v) => v + 1);
              if (g.kind === "move")
                set({
                  ...g.start,
                  entities: g.start.entities.map((v) =>
                    g.ids.includes(v.id)
                      ? {
                          ...v,
                          x: quant(v.x + p.x - g.x),
                          y: quant(v.y + p.y - g.y),
                        }
                      : v,
                  ),
                });
              if (g.kind === "size")
                set((v) => ({
                  ...v,
                  entities: v.entities.map((o) =>
                    g.ids.includes(o.id)
                      ? {
                          ...o,
                          x: quant((g.x + p.x) / 2),
                          y: quant((g.y + p.y) / 2),
                          width: Math.max(16, Math.abs(quant(p.x - g.x))),
                          height: Math.max(16, Math.abs(quant(p.y - g.y))),
                        }
                      : o,
                  ),
                }));
            }}
            onPointerUp={(e) => {
              const g = gesture.current;
              if (g?.kind === "move" && g.current) {
                undo.current.push(g.start);
                redo.current = [];
              }
              if (g?.kind === "box") {
                const p = point(e);
                select([
                  ...new Set([
                    ...g.ids,
                    ...d.entities
                      .filter(
                        (v) =>
                          v.x >= Math.min(g.x, p.x) &&
                          v.x <= Math.max(g.x, p.x) &&
                          v.y >= Math.min(g.y, p.y) &&
                          v.y <= Math.max(g.y, p.y),
                      )
                      .map((v) => v.id),
                  ]),
                ]);
              }
              gesture.current = null;
              repaint((v) => v + 1);
            }}
          />
          <div className="viewbar">
            <button
              disabled={!selected.length}
              onClick={() => (clip.current = structuredClone(selected))}
            >
              Copy
            </button>
            <button onClick={() => paste(clip.current)}>Paste</button>
            <button disabled={!selected.length} onClick={() => paste(selected)}>
              Duplicate
            </button>
            <button disabled={!selected.length} onClick={remove}>
              Delete
            </button>
            <span>{selected.length} selected</span>
          </div>
          <p>
            Drag to place regions or select a group. Shift-click adds to the
            selection.
          </p>
          {msg && <pre role="status">{msg}</pre>}
        </article>
        <aside>
          <h2>Inspector</h2>
          {one && (
            <JsonField
              name="Entity properties"
              value={one}
              apply={(v) => {
                const e = v as Entity;
                if (
                  !kinds.includes(e.kind) ||
                  !Number.isFinite(e.width) ||
                  !Number.isFinite(e.x)
                )
                  throw Error("Invalid entity");
                update({
                  entities: d.entities.map((o) => (o === one ? e : o)),
                });
                select([e.id]);
              }}
            />
          )}
          <label>
            Level ID
            <input
              value={d.id}
              onChange={(e) => update({ id: e.target.value })}
            />
          </label>
          <label>
            Title
            <input
              value={d.title}
              onChange={(e) => update({ title: e.target.value })}
            />
          </label>
          <label>
            Chapter
            <select
              value={d.chapter}
              onChange={(e) => update({ chapter: e.target.value })}
            >
              {registry.chapters.map((c) => (
                <option key={c.id}>{c.id}</option>
              ))}
            </select>
          </label>
          <label>
            Background asset
            <select
              value={d.assetBundle}
              onChange={(e) =>
                update({ assetBundle: e.target.value, theme: e.target.value })
              }
            >
              {registry.assetBundles.map((b) => (
                <option key={b.id}>{b.id}</option>
              ))}
            </select>
          </label>
          <label>
            Dialogue pack
            <select
              value={d.dialoguePack}
              onChange={(e) => update({ dialoguePack: e.target.value })}
            >
              {registry.dialoguePacks.map((p) => (
                <option key={p.id}>{p.id}</option>
              ))}
            </select>
          </label>
          <label>
            Event pack
            <select
              value={d.eventPack}
              onChange={(e) => update({ eventPack: e.target.value })}
            >
              {registry.eventPacks.map((p) => (
                <option key={p.id}>{p.id}</option>
              ))}
            </select>
          </label>
          <JsonField
            name="Camera bounds"
            value={d.camera}
            apply={(v) => update({ camera: v as DocumentLevel["camera"] })}
          />
          <h2>Objectives</h2>
          <select
            aria-label="Objective type"
            value={goalType}
            onChange={(e) => goalKind(e.target.value)}
          >
            {goalTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <button
            onClick={() => {
              let n = 1;
              while (d.objectives.some((g) => g.id === "goal-" + n)) n++;
              update({
                objectives: [
                  ...d.objectives,
                  {
                    id: "goal-" + n,
                    type: goalType,
                    title: "New " + goalType + " objective",
                  },
                ],
              });
            }}
          >
            Add objective
          </button>
          <JsonField
            name="Objective definitions"
            value={d.objectives}
            apply={(v) => {
              if (!Array.isArray(v)) throw Error("Expected objectives");
              update({ objectives: v });
            }}
          />
          <JsonField
            name="Completion conditions"
            value={d.completion}
            apply={(v) => {
              if (!Array.isArray(v)) throw Error("Expected objective IDs");
              update({ completion: v });
            }}
          />
          <button
            onClick={() => {
              const entity = one ?? d.entities.find((e) => e.kind === "spawn")!;
              let n = 1;
              while (d.events.some((e) => e.id === "event-" + n)) n++;
              update({
                events: [
                  ...d.events,
                  {
                    id: "event-" + n,
                    when: "enter",
                    target: entity.id,
                    actions: [{ type: "dialogue", text: "Present, sir!" }],
                  },
                ],
              });
            }}
          >
            Add dialogue trigger
          </button>
          <JsonField
            name="Dialogue and events"
            value={d.events}
            apply={(v) => {
              if (!Array.isArray(v)) throw Error("Expected trigger list");
              update({ events: v });
            }}
          />
          <ComedyWorkbench
            document={d}
            testEvent={(id, seed) => {
              const spawn = d.entities.find((e) => e.kind === "spawn");
              if (!spawn) return;
              const authored: DocumentLevel = {
                ...d,
                seed,
                events: [
                  ...d.events,
                  {
                    id: "preview-comedy-event",
                    when: "enter",
                    target: spawn.id,
                    actions: [{ type: "comedy", target: id }],
                  },
                ],
              };
              if (problems(authored).length) {
                say(problems(authored).join("\n"));
                return;
              }
              sessionStorage.setItem(
                "campus.playtest",
                JSON.stringify(authored),
              );
              location.assign("?playtest=1");
            }}
          />
          <JsonField
            name="Full level definition"
            value={d}
            apply={(v) => change(checked(v))}
          />
        </aside>
      </section>
    </main>
  );
}
