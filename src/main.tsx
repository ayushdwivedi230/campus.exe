import { clockText } from "./ui/field-records";
import { activePad } from "./core/input";
import type { CSSProperties } from "react";
import { WardrobeControls } from "./ui/wardrobe-controls";
import { characterPath } from "./game/characters";
import { ComedyOverlay } from "./content/comedy/overlay";
import type { ComedyCue, Humor } from "./content/comedy/model";
import { GameAudio } from "./audio/director";
import { busNames } from "./audio/mixer";
import { runEnding, type EndingBeat } from "./audio/ending";
import type { Subtitle } from "./audio/voice";
import { VoiceCaption } from "./ui/voice-caption";
import { listenDialogue } from "./ui/dialogue";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Bus, initial, type Action, type Signals } from "./core/model";
import {
  campaign,
  Input,
  defaults,
  loadSettings,
  english,
  hindi,
  write,
} from "./core/services";
import {
  levels,
  loadLevel,
  preferred,
  preview,
  authoring,
  runMode,
  daily,
  challengeDay,
  speedSeed,
  speedRandom,
  timedAttempt,
  restartRun,
} from "./levels/campaign";
import { timedRun, runTotal } from "./live/runs";
import { ShareResult } from "./ui/share-result";
import { selectLevel } from "./core/save";
import { catalog as registry } from "./live/releases";
import { award, unlocked, recordBook } from "./content/progression";
import { launch } from "./game/engine";
import { Icon } from "./ui/icons";
import "./style.css";
const names: Record<Action, string> = {
  left: "Move left",
  right: "Move right",
  jump: "Jump",
  sprint: "Sprint",
  down: "Crouch / slide",
  interact: "Interact",
  attack: "Throw / attack",
  power: "Chai boost",
  dash: "Dash",
  pause: "Pause",
};
const keyName = (v: string) =>
  v
    .replace("Key", "")
    .replace("Arrow", "")
    .replace("ShiftLeft", "Shift")
    .replace("ShiftRight", "Shift")
    .replace("Escape", "Esc");
function App() {
  const [settings, setSettings] = useState(loadSettings),
    [hud, setHud] = useState(() => initial(campaign.load().level)),
    [panel, setPanel] = useState(() =>
      new URLSearchParams(location.search).get("panel") === "settings"
        ? "settings"
        : "",
    ),
    [shot, setShot] = useState(false),
    [hadShot, setHadShot] = useState(false),
    [line, setLine] = useState(""),
    [goal, setGoal] = useState(""),
    [caption, setCaption] = useState<Subtitle>(),
    [rank, setRank] = useState(""),
    [npcPrompt, setNpcPrompt] = useState<Signals["npcDialogue"]>(),
    [downloadStatus, setDownloadStatus] = useState(""),
    [ending, setEnding] = useState<EndingBeat>(),
    [scare, setScare] = useState(""),
    [comedy, setComedy] = useState<ComedyCue>(),
    [ready, setReady] = useState(false),
    [bind, setBind] = useState<Action | null>(null);
  const [bus] = useState(() => new Bus()),
    [input] = useState(() => new Input(settings)),
    [audio] = useState(() => new GameAudio());
  const game = useRef<ReturnType<typeof launch> | null>(null),
    host = useRef<HTMLDivElement>(null),
    frame = useRef<HTMLDivElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const stopEnding = useRef<() => void>(() => {});
  const level = levels[hud.level],
    num = String(hud.level + 1).padStart(2, "0"),
    loc = settings.locale === "hi" ? hindi : english;
  const nextStory = registry.chapters.find(
    (c) => c.enabled && c.unlock.includes(level.document?.chapter ?? ""),
  );
  const systemFinale = level.document?.mechanics.includes("system-finale");
  useEffect(() => {
    audio.voice.onSubtitle = (subtitle) => {
      setCaption(subtitle);
      bus.emit(
        "speaker",
        subtitle && !subtitle.fallback ? subtitle.role : undefined,
      );
    };
    let surface = levels[campaign.load().level].audio?.surface;
    let scareTimer: ReturnType<typeof setTimeout>;
    const off = [
      bus.on("comedy", setComedy),
      bus.on("cinematic", (active) => {
        setShot(active);
        if (active) setHadShot(true);
      }),
      bus.on("hud", setHud),
      bus.on("rank", ({ seconds }) => {
        const par = levels[campaign.load().level].document?.parTime ?? 60;
        setRank(
          (seconds <= par
            ? "S · Bell beater"
            : seconds <= par * 2
              ? "A · Class cleared"
              : "B · Fashionably late") +
            " · " +
            Math.ceil(seconds) +
            "s",
        );
      }),
      bus.on("objectiveText", setGoal),
      bus.on("contentMusic", (track) => audio.chapter(track)),
      bus.on("npcDialogue", setNpcPrompt),
      bus.on("ready", setReady),
      bus.on("pause", () => setPanel("pause")),
      bus.on("chapter", (index) => {
        setHadShot(false);
        clearTimeout(scareTimer);
        setScare("");
        surface = levels[index].audio?.surface;
        audio.chapter(levels[index].audio);
      }),
      bus.on("finish", (idx) => {
        const doc = levels[idx].document;
        if (doc && !preview && runMode !== "speedrun" && runMode !== "daily") {
          const ledger = campaign.load().script;
          const extra = doc.objectives
            .filter(
              (g) =>
                g.optional && (ledger?.progress[g.id] ?? 0) >= (g.count ?? 1),
            )
            .map((g) =>
              g.id === "bonus" && doc.id === "locker-404"
                ? "golden-hall-pass"
                : g.id,
            );
          if (ledger?.flags.includes("usb-mvp")) extra.push("usb-mvp");
          award(doc.id, [...doc.rewards, ...extra]);
        }
        if (levels[idx].document?.finale) {
          const saved = campaign.load();
          if (!saved.complete) {
            campaign.save({ ...saved, complete: true });
            audio.mix.play("achievement", { bus: "ui" });
            stopEnding.current = runEnding(audio, setEnding, () =>
              setEnding(undefined),
            );
          }
        } else {
          audio.cancel();
          audio.mix.music();
          audio.mix.play("finish", { bus: "ui" });
        }
        setPanel("finish");
      }),
      listenDialogue(bus, "line", setLine, 3700),
      bus.on("line", (text) => audio.voice.speakText(text)),
      bus.on("voice", (request) => {
        void audio.voice.say(request);
      }),
      bus.on("scare", (text) =>
        audio.scare(
          () => {
            clearTimeout(scareTimer);
            setScare(text);
            scareTimer = setTimeout(() => setScare(""), 1750);
          },
          text === "ID CARD KAHAN HAI?!"
            ? { id: "locker-principal", priority: 9 }
            : text === "PRESENT, SIR?!"
              ? undefined
              : null,
        ),
      ),
      bus.on("lockerScare", ({ first, response }) =>
        audio.scare(
          () => {
            clearTimeout(scareTimer);
            setScare("ID CARD KAHAN HAI?!");
            scareTimer = setTimeout(() => setScare(""), 1750);
          },
          first,
          response,
        ),
      ),
      bus.on("audioWorld", (state) => audio.mix.world(state)),
      bus.on("audio", (event) => {
        const cue = typeof event === "string" ? event : event.cue;
        const stepSurface =
          typeof event === "string" ? undefined : event.surface;
        if (cue === "step")
          audio.mix.play(cue, { surface: stepSurface ?? surface, gain: 0.15 });
        else audio.mix.play(cue);
      }),
    ];
    if (runMode === "speedrun")
      input.settings = { ...settings, randomComedy: speedRandom };
    game.current = launch(host.current!, bus, input);
    const unlock = () => audio.unlock();
    const blur = () => {
      audio.pause(document.hidden);
      if (document.hidden) setPanel((p) => p || "pause");
    };
    document.addEventListener("pointerdown", unlock, { once: true });
    document.addEventListener("keydown", unlock, { once: true });
    document.addEventListener("visibilitychange", blur);
    return () => {
      off.forEach((f) => f());
      input.destroy();
      game.current?.destroy();
      document.removeEventListener("visibilitychange", blur);
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
      clearTimeout(scareTimer);
      stopEnding.current();
      audio.voice.onSubtitle = undefined;
      audio.destroy();
    };
  }, []);
  useEffect(() => {
    input.settings = {
      ...settings,
      randomComedy:
        runMode === "speedrun" ? speedRandom : settings.randomComedy,
    };
    audio.configure(settings);
    write("settings", settings);
  }, [settings]);
  useEffect(() => {
    input.enabled = !panel;
    if (panel) input.clear();
    game.current?.pause(!!panel);
    audio.pause(!!panel && panel !== "finish");
    setBind(null);
    if (panel && !dialog.current?.open) dialog.current?.showModal();
    if (!panel && dialog.current?.open) {
      dialog.current.close();
      host.current?.focus({ preventScroll: true });
    }
  }, [panel, ready]);
  useEffect(() => {
    if (panel !== "pause" || !settings.gamepad) return;
    let last = true,
      handle = 0;
    const frame = () => {
      const press = !!activePad()?.buttons[9]?.pressed;
      if (press && !last) {
        setPanel("");
        return;
      }
      last = press;
      handle = requestAnimationFrame(frame);
    };
    handle = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(handle);
  }, [panel, settings.gamepad]);
  useEffect(() => {
    if (!bind) return;
    const key = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code !== "Escape") {
        const b = { ...settings.bindings };
        for (const a of Object.keys(b) as Action[])
          b[a] = b[a].filter((x) => x !== e.code);
        b[bind] = [e.code];
        setSettings({ ...settings, bindings: b });
      }
      setBind(null);
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [bind, settings]);
  const downloadVoices = () => {
    const worker = navigator.serviceWorker?.controller;
    if (!worker) {
      setDownloadStatus(
        "Open the production preview online to download voices.",
      );
      return;
    }
    const channel = new MessageChannel();
    setDownloadStatus("Downloading dialogue…");
    channel.port1.onmessage = ({ data }) => {
      channel.port1.close();
      setDownloadStatus(
        data
          ? "Dialogue available offline."
          : "Download failed. Reconnect and retry.",
      );
    };
    worker.postMessage("campus-download-voices", [channel.port2]);
  };
  const next = async () => {
    stopEnding.current();
    stopEnding.current = () => {};
    setEnding(undefined);
    if (
      (runMode === "speedrun" || runMode === "daily") &&
      hud.level === levels.length - 1
    ) {
      restartRun();
      return;
    }
    const levelIndex = (hud.level + 1) % levels.length;
    try {
      const destination = await loadLevel(levelIndex);
      const parent = registry.chapters.find(
        (c) => c.id === destination.document?.chapter,
      );
      if (
        !preview &&
        runMode !== "speedrun" &&
        (!parent ||
          !unlocked(parent) ||
          !destination.document?.prerequisites.every((id) =>
            recordBook().completed.includes(id),
          ))
      )
        throw Error("Complete the prerequisites before continuing.");
    } catch (e) {
      setLine(String(e));
      return;
    }
    setGoal("");
    setRank("");
    campaign.save({
      version: 1,
      level: levelIndex,
      checkpoint: false,
      claimed: [],
      complete: false,
    });
    const nextQuery = new URLSearchParams(location.search);
    if (nextQuery.has("level") && runMode !== "speedrun")
      nextQuery.set("level", levels[levelIndex].document!.id);
    nextQuery.delete("panel");
    history.replaceState(null, "", "?" + nextQuery.toString());
    if (!preview && (runMode === "story" || runMode === "new"))
      write("last-play", "?" + nextQuery.toString());
    setLine("");
    setPanel("");
    game.current?.restart();
  };
  const button = (icon: string, title: string, fn: () => void) => (
    <button
      className="iconbtn"
      aria-label={title}
      title={title}
      onClick={() => {
        audio.mix.play("notify", { bus: "ui", gain: 0.11 });
        fn();
      }}
    >
      <Icon name={icon} />
    </button>
  );
  const touch = (a: Action, label: string) => (
    <button
      aria-label={names[a]}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        input.touch(a, true);
      }}
      onPointerUp={() => input.touch(a, false)}
      onLostPointerCapture={() => input.touch(a, false)}
    >
      {label}
    </button>
  );
  const controls = [
    ["left", "Move"],
    ["jump", "Jump"],
    ["sprint", "Sprint"],
    ["interact", "Interact"],
  ] as const;
  return (
    <div
      className={
        "playfield" +
        (settings.highContrast ? " contrast" : "") +
        (comedy && !settings.reduced ? " hud-event" : "")
      }
      style={{ "--touch-scale": settings.touchSize } as CSSProperties}
    >
      <header>
        <div className="bar">
          <a
            className="brand"
            href="./"
            aria-label="Title screen"
            style={{ textDecoration: "none" }}
          >
            <img
              className="brand-character"
              src={characterPath("attendance-ghost", "portrait")}
              alt=""
              width={38}
              height={38}
            />
            <strong>
              Campus<span>.exe</span>
            </strong>
          </a>
          <span className="strap">REALITY IS GLITCHED</span>
          <div className="tools">
            <span className="online">
              <i /> SYSTEM ONLINE
            </span>
            {button(
              settings.muted ? "mute" : "sound",
              settings.muted ? "Enable sound" : "Mute sound",
              () => setSettings({ ...settings, muted: !settings.muted }),
            )}
            {button("settings", loc.settings, () => setPanel("settings"))}
          </div>
        </div>
      </header>
      <main>
        {level.document?.legacy && (
          <a className="school-entry" href="?track=school">
            Play School Is Not Normal
          </a>
        )}
        <section className="chapter">
          <div>
            <div className="eyebrow">
              <span className="ticks">///</span> STORY MODE <b>/</b> CHAPTER{" "}
              {num}
            </div>
            <h1>
              {level.name}
              <span>.</span>
            </h1>
          </div>
          <div className="location">
            <Icon name="pin" size={15} />
            {level.location}
          </div>
        </section>
        <div
          className={
            "cabinet" +
            (level.document?.mechanics.includes("battery-blackout") &&
            hud.battery < 30
              ? " battery-blackout"
              : "")
          }
          ref={frame}
        >
          <div className="hud">
            <div className="stat">
              <small>VITALS</small>
              <div className="hearts">
                {[1, 2, 3].map((x) => (
                  <span key={x} style={{ opacity: x <= hud.health ? 1 : 0.2 }}>
                    <Icon name="heart" size={21} />
                  </span>
                ))}
              </div>
            </div>
            {hud.stamina !== undefined && (
              <div className="stat">
                <small>STAMINA</small>
                <b>{hud.stamina}%</b>
              </div>
            )}
            {hud.attendance !== undefined && (
              <div className="stat">
                <small>ATTENDANCE</small>
                <b>{Number(hud.attendance.toFixed(2))}%</b>
              </div>
            )}
            {(settings.hud === "full" ||
              hud.battery < 24 ||
              level.document?.mechanics.includes("battery-blackout")) && (
              <div className="stat battery">
                <small>BATTERY</small>
                <div>
                  <span className="cells">
                    {Array.from({ length: 8 }, (_, i) => (
                      <i
                        key={i}
                        style={{
                          opacity: i < Math.ceil(hud.battery / 12.5) ? 1 : 0.16,
                        }}
                      />
                    ))}
                  </span>
                  <b>{Math.ceil(hud.battery)}%</b>
                </div>
              </div>
            )}
            {(runMode === "speedrun" ||
              runMode === "daily" ||
              settings.hud === "streamer") && (
              <div className="stat">
                <small>TIME</small>
                <b>
                  {clockText(hud.seconds ?? 0)}
                  {runMode === "daily" && " / " + clockText(daily.time)}
                </b>
              </div>
            )}
            {runMode === "speedrun" && levels.length > 1 && (
              <div className="stat">
                <small>ROUTE</small>
                <b>
                  {clockText(
                    (hud.seconds ?? 0) +
                      runTotal({
                        stamp: 0,
                        splits: timedRun(timedAttempt).splits.slice(
                          0,
                          hud.level,
                        ),
                      }).seconds,
                  )}
                </b>
              </div>
            )}
            {(settings.hud === "streamer" ||
              runMode === "speedrun" ||
              runMode === "daily") && (
              <div className="stat">
                <small>RETRIES</small>
                <b>{hud.deaths ?? 0}</b>
              </div>
            )}
            {hud.bossProgress && (
              <div className="stat">
                <small>PHASES</small>
                <b>{hud.bossProgress}</b>
              </div>
            )}
            <div
              className="stat collectibles"
              style={
                level.objective.count === 0 ? { display: "none" } : undefined
              }
            >
              <small>
                {!level.document?.legacy
                  ? "ITEMS"
                  : level.document.id === "roll-call"
                    ? "SLIPS"
                    : level.document.id === "lunch-run"
                      ? "SAMOSA"
                      : "BELL HITS"}
              </small>
              <div>
                <Icon name="slip" size={17} />
                <b>
                  {hud.collected} <em>/ {level.objective.count}</em>
                </b>
              </div>
            </div>
            <div className="gamebuttons">
              {caption && (
                <button
                  className="iconbtn voice-skip"
                  aria-label="Skip dialogue"
                  title="Skip dialogue"
                  onClick={() => audio.voice.skip()}
                >
                  »
                </button>
              )}
              {button("pause", "Pause game", () => setPanel("pause"))}
              {button("expand", "Toggle fullscreen", () => {
                if (document.fullscreenElement) void document.exitFullscreen();
                else
                  frame.current
                    ?.requestFullscreen?.()
                    .catch(() =>
                      setLine("Fullscreen unavailable in this browser."),
                    );
              })}
            </div>
          </div>
          <div className="screen">
            <div
              className="world"
              tabIndex={-1}
              ref={host}
              aria-label="Playable campus corridor"
            />
            <div className="zone">
              <i /> {level.location.toUpperCase()} <span>//</span> SECTOR {num}
            </div>
            {!ready && <div className="loading">Loading campus…</div>}
            {shot && !panel && (
              <div className="cinematic-buttons">
                <button onClick={() => bus.emit("cinematicCommand", "skip")}>
                  Skip scene
                </button>
              </div>
            )}
            {npcPrompt && (
              <div
                className="lab-prompt"
                role="group"
                aria-label={npcPrompt.actor}
              >
                <strong>{npcPrompt.actor}</strong>
                <p>{npcPrompt.text}</p>
                {npcPrompt.choices.map((choice, index) => (
                  <button
                    key={choice}
                    onClick={() => {
                      bus.emit("npcChoose", index);
                      host.current?.focus();
                    }}
                  >
                    {choice}
                  </button>
                ))}
                <button
                  onClick={() => {
                    bus.emit("npcChoose", -1);
                    host.current?.focus();
                  }}
                >
                  Leave conversation
                </button>
              </div>
            )}
            {line && (
              <div
                className={
                  settings.subtitles && caption?.text === line
                    ? "dialogue visually-hidden"
                    : "dialogue"
                }
                role="status"
              >
                {line}
              </div>
            )}
            {settings.subtitles &&
              caption &&
              caption.id !== "present" &&
              panel !== "finish" && (
                <VoiceCaption
                  caption={caption}
                  player={audio.voice}
                  size={settings.subtitleSize}
                />
              )}
            {comedy && !panel && !npcPrompt && !scare && (
              <ComedyOverlay
                cue={comedy}
                respond={() => bus.emit("comedyRespond", true)}
              />
            )}
            {scare && (
              <div
                className={
                  "scare " +
                  (settings.reduced || settings.jumpscares === "soft"
                    ? "quiet"
                    : "")
                }
              >
                {settings.jumpscares === "full" && !settings.reduced && (
                  <img
                    className="scare-character"
                    src={characterPath(
                      scare.startsWith("Beta,")
                        ? "professor"
                        : scare === "ID CARD KAHAN HAI?!"
                          ? "principal"
                          : "attendance-ghost",
                      "sprite",
                    )}
                    alt=""
                  />
                )}
                <span>{scare}</span>
              </div>
            )}
          </div>
          <div className="touch">
            {touch("left", "◀")}
            {touch("right", "▶")}
            {touch("down", "↓")}
            {touch("sprint", "Run")}
            {touch("jump", "Jump")}
            {touch("interact", "Use")}
            {touch("attack", "Hit")}
            {touch("dash", "Dash")}
            {touch("power", "Q")}
          </div>
          <div className="rail">
            <span>
              <i /> {hud.hidden ? "HIDING" : "LIVE SESSION"}
            </span>
            <div
              className="route"
              role="progressbar"
              aria-label="Chapter position"
              aria-valuemin={0}
              aria-valuemax={level.width}
              aria-valuenow={hud.x}
            >
              <i
                style={{
                  width: Math.max(2, (hud.x / level.width) * 100) + "%",
                }}
              />
            </div>
            <span>
              CH. {num} / {String(levels.length).padStart(2, "0")}
            </span>
          </div>
        </div>
        <section className="info">
          <article className="mission">
            <div className="tile">
              <Icon name="flag" size={24} />
            </div>
            <div>
              <div className="eyebrow gold">{loc.objective}</div>
              <h2>{goal || level.objective.title}</h2>
              <p>{level.objective.detail}</p>
            </div>
          </article>
          <article className="guide">
            <div className="guidehead">
              <div className="eyebrow">
                <Icon name="keys" size={17} /> {loc.controls}
              </div>
              <button className="link" onClick={() => setPanel("controls")}>
                View all <Icon name="arrow" size={12} />
              </button>
            </div>
            <div className="keys">
              {controls.map(([a, label]) => (
                <span key={a}>
                  <kbd>
                    {a === "left"
                      ? keyName(settings.bindings.left[0] || "–") +
                        " / " +
                        keyName(settings.bindings.right[0] || "–")
                      : keyName(settings.bindings[a][0] || "–")}
                  </kbd>
                  {label}
                </span>
              ))}
            </div>
          </article>
        </section>
        <footer>
          <span>
            <span className="tinyghost">▦</span> CAMPUS.EXE
          </span>
          <span>
            <a href="?library=1">Level library</a>{" "}
            <a href="?track=school">School Is Not Normal</a>{" "}
            <a href="?track=college">College Is Cursed</a>
          </span>
          <span>
            LOCAL SAVE <i />
          </span>
        </footer>
      </main>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          if (panel !== "finish") setPanel("");
        }}
      >
        <div className="modalhead">
          <div className="eyebrow">CAMPUS.EXE / CONSOLE</div>
          {panel !== "finish" &&
            button("close", "Close menu", () => setPanel(""))}
        </div>
        <h2>
          {panel === "finish"
            ? level.document?.finale
              ? "Campus cleared!"
              : "Chapter cleared!"
            : panel === "settings"
              ? loc.settings
              : panel === "controls"
                ? loc.controls
                : loc.paused}
        </h2>
        {panel === "finish" ? (
          <>
            {ending && (
              <section
                className={
                  "ending ending-" +
                  ending +
                  (settings.reduced || settings.jumpscares !== "full"
                    ? " ending-calm"
                    : "") +
                  (settings.reduceFlashes ? " ending-no-flash" : "")
                }
                aria-label="Ending cinematic"
              >
                {(ending === "farewell" ||
                  ending === "vanish" ||
                  ending === "lunge") && (
                  <img
                    src={characterPath("attendance-ghost", "sprite")}
                    alt=""
                    className={
                      settings.reduced || settings.jumpscares === "soft"
                        ? "ghost-portrait calm"
                        : "ghost-portrait"
                    }
                  />
                )}
                {systemFinale && ending === "vanish" && (
                  <div className="gold-particles" aria-hidden="true">
                    {Array.from({ length: 15 }, (_, i) => (
                      <i
                        key={i}
                        style={{
                          left: 15 + i * 5 + "%",
                          top: 24 + ((i * 19) % 48) + "%",
                          animationDelay: i * 23 + "ms",
                        }}
                      />
                    ))}
                  </div>
                )}
                {(ending === "credits" ||
                  ending === "recalculated" ||
                  ending === "lunge") && (
                  <div className="credits">
                    <strong>Campus.exe</strong>
                    <small>
                      {systemFinale
                        ? "MISSION COMPLETED — ACADEMIC COMEBACK"
                        : "Thanks for attending."}
                    </small>
                    {systemFinale && (
                      <small>
                        Reality Control Department · Closed for maintenance
                      </small>
                    )}
                  </div>
                )}
                {ending === "recalculated" && (
                  <p role="status">Attendance recalculated: 74.99%.</p>
                )}
                {ending === "outro" && (
                  <p>
                    {systemFinale
                      ? "MORE CHAOS COMING..."
                      : "Placement season coming in a future campaign."}
                  </p>
                )}
                {settings.subtitles && caption && (
                  <VoiceCaption
                    caption={caption}
                    player={audio.voice}
                    size={settings.subtitleSize}
                  />
                )}
                <button
                  onClick={() => {
                    stopEnding.current();
                    setEnding(undefined);
                  }}
                >
                  Skip cinematic
                </button>
              </section>
            )}
            <p>
              {level.document?.finale
                ? systemFinale
                  ? "Achievement unlocked · Bhoot bhi tere se pareshan hai."
                  : "The bell is silent. You survived the semester."
                : level.objective.title + " · Complete"}
            </p>
            {level.document?.mechanics.some((v) => v.endsWith("-story")) &&
              rank && <p>{rank}</p>}
            {level.document?.mechanics.includes("principal-office") && (
              <p>
                The bell is broken. Something inside just answered roll call.
              </p>
            )}
            {nextStory &&
              !levels[hud.level + 1] &&
              hud.level === levels.length - 1 &&
              unlocked(nextStory) && (
                <p>
                  <a
                    className="school-entry"
                    href={"?track=" + nextStory.track}
                  >
                    Continue to {nextStory.title}
                  </a>
                </p>
              )}
            {level.document?.mechanics.includes("hod-arena") && (
              <p>
                Internal marks restored. Beyond campus, another system starts
                up.
              </p>
            )}
            {runMode === "daily" && (
              <p>
                {(timedRun(timedAttempt).splits[0]?.seconds ?? 0) <= daily.time
                  ? "Daily Chaos target met"
                  : "Daily Chaos target expired"}
              </p>
            )}
            <ShareResult
              level={level.name}
              seconds={
                runMode === "speedrun" || runMode === "daily"
                  ? runTotal(timedRun(timedAttempt)).seconds
                  : (campaign.load().elapsed ?? hud.seconds ?? 0)
              }
              deaths={
                runMode === "speedrun" || runMode === "daily"
                  ? runTotal(timedRun(timedAttempt)).deaths
                  : (campaign.load().deaths ?? hud.deaths ?? 0)
              }
              seed={
                runMode === "daily"
                  ? daily.seed
                  : runMode === "speedrun"
                    ? speedSeed
                    : undefined
              }
              link={
                runMode === "daily"
                  ? new URL("?daily=1&day=" + challengeDay, location.href).href
                  : runMode === "speedrun"
                    ? (() => {
                        const link = new URL(location.href);
                        link.searchParams.delete("attempt");
                        link.searchParams.delete("panel");
                        return link.href;
                      })()
                    : undefined
              }
            />
            <button className="primary" onClick={next}>
              {hud.level === levels.length - 1 ? "Play again" : "Next chapter"}
            </button>
          </>
        ) : panel === "pause" ? (
          <>
            <button className="primary" onClick={() => setPanel("")}>
              {loc.resume}
            </button>
            <button
              onClick={() => {
                setPanel("");
                audio.voice.replay();
              }}
            >
              Replay last dialogue
            </button>
            {hadShot && (
              <button
                onClick={() => {
                  setPanel("");
                  requestAnimationFrame(() =>
                    bus.emit("cinematicCommand", "replay"),
                  );
                }}
              >
                Replay scene
              </button>
            )}
            {preview &&
              new URLSearchParams(location.search).has("releasePreview") && (
                <a className="ink-back" href="?front=publishing">
                  Publishing desk
                </a>
              )}
            <a className="ink-back" href="./">
              Title screen
            </a>
            {(runMode === "daily" || runMode === "speedrun") && (
              <button onClick={restartRun}>Reset timed run</button>
            )}
            <button onClick={() => setPanel("controls")}>Controls</button>
            <button onClick={() => setPanel("settings")}>Settings</button>
          </>
        ) : panel === "settings" ? (
          <>
            <label>
              Game sound
              <input
                type="checkbox"
                checked={!settings.muted}
                onChange={() =>
                  setSettings({ ...settings, muted: !settings.muted })
                }
              />
            </label>
            <label>
              Spoken dialogue
              <input
                type="checkbox"
                checked={settings.voices}
                onChange={(e) =>
                  setSettings({ ...settings, voices: e.target.checked })
                }
              />
            </label>
            <button onClick={downloadVoices}>
              Download dialogue for offline play
            </button>
            {downloadStatus && <p role="status">{downloadStatus}</p>}
            <WardrobeControls
              appearance={settings.appearance}
              change={(appearance) => setSettings({ ...settings, appearance })}
            />
            <label>
              HUD layout
              <select
                value={settings.hud}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    hud: e.target.value as typeof settings.hud,
                  })
                }
              >
                <option value="full">Full</option>
                <option value="streamer">Streamer</option>
                <option value="minimal">Minimal</option>
              </select>
            </label>
            <label>
              Graphics quality
              <select
                value={settings.graphics}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    graphics: e.target.value as typeof settings.graphics,
                  })
                }
              >
                <option value="standard">Standard</option>
                <option value="low">Low</option>
              </select>
            </label>
            <label>
              Touch control size
              <input
                type="range"
                min=".85"
                max="1.5"
                step=".05"
                value={settings.touchSize}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    touchSize: Number(e.target.value),
                  })
                }
              />
            </label>
            <label>
              Gamepad controls
              <input
                type="checkbox"
                checked={settings.gamepad}
                onChange={(e) =>
                  setSettings({ ...settings, gamepad: e.target.checked })
                }
              />
            </label>
            <label>
              Screen shake
              <input
                type="checkbox"
                checked={settings.screenShake}
                onChange={(e) =>
                  setSettings({ ...settings, screenShake: e.target.checked })
                }
              />
            </label>
            <label>
              High contrast
              <input
                type="checkbox"
                checked={settings.highContrast}
                onChange={(e) =>
                  setSettings({ ...settings, highContrast: e.target.checked })
                }
              />
            </label>
            <details className="volume-controls">
              <summary>Audio levels</summary>
              {busNames.map((name) => (
                <label key={name}>
                  {name}
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step=".01"
                    value={settings.volumes[name]}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        volumes: {
                          ...settings.volumes,
                          [name]: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>
              ))}
            </details>
            <label>
              Subtitles{" "}
              <input
                type="checkbox"
                checked={settings.subtitles}
                onChange={(e) =>
                  setSettings({ ...settings, subtitles: e.target.checked })
                }
              />
            </label>
            <label>
              Subtitle size{" "}
              <input
                type="range"
                min=".8"
                max="1.4"
                step=".1"
                value={settings.subtitleSize}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    subtitleSize: Number(e.target.value),
                  })
                }
              />
            </label>
            <label>
              Jumpscares
              <select
                value={settings.jumpscares}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    jumpscares: e.target.value as typeof settings.jumpscares,
                  })
                }
              >
                <option value="full">Full</option>
                <option value="soft">Reduced</option>
                <option value="off">Off</option>
              </select>
            </label>
            <label>
              Humor profile
              <select
                value={settings.humor}
                onChange={(e) => {
                  const humor = e.target.value as Humor;
                  setSettings({
                    ...settings,
                    humor,
                    clean: humor !== "hostel",
                  });
                }}
              >
                <option value="clean">Clean Bakchodi</option>
                <option value="hostel">Hostel Mode</option>
                <option value="streamer">Streamer Mode</option>
              </select>
            </label>
            <label>
              Random comedy events
              <input
                type="checkbox"
                checked={settings.randomComedy}
                onChange={(e) =>
                  setSettings({ ...settings, randomComedy: e.target.checked })
                }
              />
            </label>
            <label>
              Streamer bleep sounds
              <input
                type="checkbox"
                checked={settings.comedyBleeps}
                onChange={(e) =>
                  setSettings({ ...settings, comedyBleeps: e.target.checked })
                }
              />
            </label>
            <label>
              Reduce flashes
              <input
                type="checkbox"
                checked={settings.reduceFlashes}
                onChange={() =>
                  setSettings({
                    ...settings,
                    reduceFlashes: !settings.reduceFlashes,
                  })
                }
              />
            </label>
            <label>
              Reduced motion
              <input
                type="checkbox"
                checked={settings.reduced}
                onChange={() =>
                  setSettings({ ...settings, reduced: !settings.reduced })
                }
              />
            </label>
            <label>
              Menu language
              <select
                value={settings.locale}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    locale: e.target.value as "en" | "hi",
                  })
                }
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
              </select>
            </label>
            <button onClick={() => setPanel("controls")}>
              Configure controls
            </button>
          </>
        ) : panel === "controls" ? (
          <>
            <p>Select a binding, then press a key.</p>
            <div className="bindinglist">
              {(Object.keys(defaults) as Action[]).map((a) => (
                <label key={a}>
                  {names[a]}
                  <button onClick={() => setBind(a)}>
                    {bind === a
                      ? "Press a key…"
                      : settings.bindings[a].map(keyName).join(" / ") ||
                        "Unbound"}
                  </button>
                </label>
              ))}
            </div>
            <button
              onClick={() =>
                setSettings({ ...settings, bindings: { ...defaults } })
              }
            >
              Restore defaults
            </button>
          </>
        ) : null}
      </dialog>
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
async function boot() {
  const q = new URLSearchParams(location.search);
  if (authoring && q.has("editor")) {
    const { Editor } = await import("./content/editor");
    root.render(<Editor />);
    return;
  }
  if (q.has("arena")) {
    const { ActorLab } = await import("./ui/actor-lab");
    root.render(<ActorLab />);
    return;
  }
  if (q.has("track") && !preview && runMode !== "speedrun") {
    const start = registry.chapters.find((c) => c.track === q.get("track"));
    if (!start || !unlocked(start))
      throw Error(
        "Complete " +
          (registry.chapters.find((c) => c.id === start?.unlock[0])?.title ??
            "the prerequisite chapter") +
          " to unlock this chapter.",
      );
  }
  if (q.has("level") && runMode !== "speedrun" && runMode !== "daily") {
    const requested = q.get("level"),
      chapter = registry.chapters.find((c) =>
        c.levels.includes(requested ?? ""),
      );
    if (!chapter || !unlocked(chapter))
      throw Error("This chapter is unavailable or locked.");
    const candidate = await loadLevel(preferred);
    if (
      !candidate.document?.prerequisites.every((id) =>
        recordBook().completed.includes(id),
      )
    )
      throw Error("Complete the prerequisite levels first.");
    selectLevel(preferred);
  }
  let index = campaign.load().level;
  try {
    await loadLevel(index);
  } catch (error) {
    if (preview || q.has("level")) throw error;
    let found = false;
    for (let i = 0; i < levels.length; i++) {
      if (i === index) continue;
      try {
        await loadLevel(i);
        selectLevel(i);
        found = true;
        break;
      } catch {
        /* Try the next installed chapter. */
      }
    }
    if (!found) throw error;
  }
  if (!preview && (runMode === "story" || runMode === "new")) {
    q.delete("panel");
    write("last-play", q.size ? "?" + q.toString() : "?play=1");
  }
  root.render(<App />);
}
void boot().catch((e) =>
  root.render(
    <main>
      <h1>Level unavailable</h1>
      <p>{String(e)}</p>
      <a href="?library=1">Open level library</a>
    </main>,
  ),
);
import "./ui/field-guide.css";
