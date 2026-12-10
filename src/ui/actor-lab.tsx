import { useEffect, useRef, useState } from "react";
import { Arena } from "../actors/arena";
import { roster, type CharacterId } from "../actors/roster";
import { weapons, type Weapon } from "../actors/combat";
import { Bus, type Action, type Signals } from "../core/model";
import { Input } from "../core/input";
import { loadSettings } from "../core/settings";
import { launch } from "../game/engine";
import { GameAudio } from "../audio/director";
import { VoiceCaption } from "./voice-caption";
import type { Subtitle } from "../audio/voice";
import { characterPath } from "../game/characters";

export function ActorLab() {
  const mount = useRef<HTMLDivElement>(null);
  const controller = useRef<Input>(null);
  const [bus] = useState(() => new Bus());
  const [id, setId] = useState<CharacterId>("professor");
  const [temper, setTemper] = useState<
    "default" | "hostile" | "neutral" | "friendly"
  >("default");
  const [boss, setBoss] = useState(false);
  const [debug, setDebug] = useState(true);
  const [position, setPosition] = useState(540);
  const [ready, setReady] = useState(false);
  const [line, setLine] = useState("");
  const [stats, setStats] = useState<Signals["arenaHud"]>();
  const [prompt, setPrompt] = useState<Signals["npcDialogue"]>();
  const [caption, setCaption] = useState<Subtitle>();
  const [audio] = useState(() => new GameAudio());
  const [weapon, setWeapon] = useState<Weapon>("backpack");

  useEffect(() => {
    const settings = loadSettings();
    const input = new Input(settings);
    controller.current = input;
    audio.configure(settings);
    audio.voice.onSubtitle = (value) => {
      setCaption(value);
      bus.emit("speaker", value?.role);
    };
    const off = [
      bus.on("arenaHud", setStats),
      bus.on("ready", setReady),
      bus.on("line", setLine),
      bus.on("npcDialogue", setPrompt),
      bus.on("audio", (cue) =>
        audio.mix.play(typeof cue === "string" ? cue : cue.cue),
      ),
      bus.on("voice", (voice) => {
        void audio.voice.say(voice);
      }),
    ];
    const unlock = () => audio.unlock();
    window.addEventListener("keydown", unlock, { once: true });
    window.addEventListener("pointerdown", unlock, { once: true });
    const game = launch(mount.current!, bus, input, new Arena(bus, input));
    return () => {
      off.forEach((close) => close());
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("pointerdown", unlock);
      controller.current = null;
      input.destroy();
      game.destroy();
      audio.destroy();
    };
  }, [audio, bus]);
  const actor = roster[id];
  return (
    <main className="actor-lab">
      <header className="lab-head">
        <div>
          <p className="eyebrow">Campus.exe</p>
          <h1>
            Character Lab<span>.</span>
          </h1>
        </div>
        <a href="./">Campaign</a>
      </header>
      <p className="lab-help">
        Move with A/D, jump with Space, sprint with Shift, crouch with S. E
        interacts or hides under the desk. F uses the selected item. Q activates
        temporary invisibility.
      </p>
      <div className="lab-grid">
        <section aria-label="AI test arena">
          <div className="cabinet">
            <div className="hud">
              <span>Vitals {stats?.vitals ?? 3}</span>
              <span>Test tokens {stats?.tokens ?? 3}</span>
              <span>{stats?.hidden ? "Concealed" : "Visible"}</span>
              <span>Actors {stats?.actors ?? 0}</span>
            </div>
            <div className="screen">
              <div className="world" ref={mount} tabIndex={-1} />
              {!ready && <span className="loading">Loading arena…</span>}
              {caption && (
                <VoiceCaption caption={caption} player={audio.voice} size={1} />
              )}
              {line && (
                <p className="dialogue" role="status">
                  {line}
                </p>
              )}
              {prompt && (
                <div
                  className="lab-prompt"
                  role="group"
                  aria-label={prompt.actor}
                >
                  <strong>{prompt.actor}</strong>
                  <p>{prompt.text}</p>
                  {prompt.choices.map((choice, index) => (
                    <button
                      key={choice}
                      onClick={() => {
                        bus.emit("npcChoose", index);
                        mount.current?.focus();
                      }}
                    >
                      {choice}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      bus.emit("npcChoose", -1);
                      mount.current?.focus();
                    }}
                  >
                    Leave conversation
                  </button>
                </div>
              )}
            </div>
            <div className="touch">
              {(
                [
                  ["left", "Left"],
                  ["right", "Right"],
                  ["jump", "Jump"],
                  ["down", "Crouch"],
                  ["interact", "Use"],
                  ["attack", "Hit"],
                  ["power", "Hide"],
                ] as [Action, string][]
              ).map(([action, label]) => (
                <button
                  key={action}
                  onPointerDown={(event) => {
                    event.preventDefault();
                    event.currentTarget.setPointerCapture(event.pointerId);
                    controller.current?.touch(action, true);
                  }}
                  onPointerUp={() => controller.current?.touch(action, false)}
                  onLostPointerCapture={() =>
                    controller.current?.touch(action, false)
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {!!stats?.flags.length && (
            <p className="lab-help">
              Quest flags {stats.flags.join(", ")} · Relationships{" "}
              {Object.entries(stats.trust)
                .map(([actor, trust]) => actor + " " + trust)
                .join(", ")}
            </p>
          )}
        </section>
        <aside className="lab-controls" aria-label="Character controls">
          <img src={characterPath(actor.art, "sprite")} alt={actor.name} />
          <label>
            Character{" "}
            <select
              value={id}
              onChange={(e) => setId(e.target.value as CharacterId)}
            >
              {Object.entries(roster).map(([key, value]) => (
                <option value={key} key={key}>
                  {value.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Allegiance{" "}
            <select
              value={temper}
              onChange={(e) => setTemper(e.target.value as typeof temper)}
            >
              <option value="default">Use profile</option>
              <option value="friendly">Friendly</option>
              <option value="neutral">Neutral</option>
              <option value="hostile">Hostile</option>
            </select>
          </label>
          <label>
            Spawn X{" "}
            <input
              type="number"
              min="100"
              max="2200"
              step="10"
              value={position}
              onChange={(e) => setPosition(Number(e.target.value))}
            />
          </label>
          <label>
            Boss durability{" "}
            <input
              type="checkbox"
              checked={boss}
              onChange={(e) => setBoss(e.target.checked)}
            />
          </label>
          <button
            disabled={!ready}
            onClick={() => {
              bus.emit("arenaSpawn", {
                id,
                x: position,
                temper: temper === "default" ? undefined : temper,
                boss,
              });
              mount.current?.focus();
            }}
          >
            Spawn character
          </button>
          <label>
            Combat item{" "}
            <select
              value={weapon}
              onChange={(e) => {
                const next = e.target.value as Weapon;
                setWeapon(next);
                bus.emit("arenaWeapon", next);
              }}
            >
              {Object.keys(weapons).map((key) => (
                <option key={key}>{key}</option>
              ))}
            </select>
          </label>
          <label>
            AI overlays{" "}
            <input
              type="checkbox"
              checked={debug}
              onChange={(e) => {
                setDebug(e.target.checked);
                bus.emit("arenaDebug", e.target.checked);
              }}
            />
          </label>
          <button
            disabled={!ready}
            onClick={() => {
              bus.emit("arenaClear", true);
              setLine("");
              mount.current?.focus();
            }}
          >
            Clear arena
          </button>
        </aside>
      </div>
    </main>
  );
}
