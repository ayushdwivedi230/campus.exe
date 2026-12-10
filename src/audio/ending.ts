import { endingMusic, type VoiceId } from "./content";
import type { GameAudio } from "./director";
export type EndingBeat =
  | "farewell"
  | "vanish"
  | "credits"
  | "recalculated"
  | "silence"
  | "lunge"
  | "outro";
export function runEnding(
  audio: GameAudio,
  show: (beat: EndingBeat) => void,
  complete: () => void,
) {
  const abort = new AbortController();
  const wait = (ms: number) =>
    new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        abort.signal.removeEventListener("abort", done);
        resolve();
      };
      const timer = setTimeout(done, ms);
      abort.signal.addEventListener("abort", done, { once: true });
    });
  const say = (id: VoiceId, priority = 8) =>
    audio.voice.say({ id, priority, interruptible: false });
  const active = () => !abort.signal.aborted;
  const sequence = async () => {
    audio.chapter();
    audio.mix.music(endingMusic.farewell);
    show("farewell");
    for (const id of ["ending-75", "ending-reply", "ending-bye"] as const) {
      if (!active()) return;
      await say(id);
      if (!active()) return;
      await wait(450);
    }
    if (!active()) return;
    show("vanish");
    audio.mix.play("spark", { bus: "cinematic" });
    await wait(850);
    if (!active()) return;
    show("credits");
    audio.mix.music(endingMusic.credits);
    await wait(2500);
    if (!active()) return;
    show("recalculated");
    audio.mix.play("notify", { bus: "ui" });
    audio.mix.music();
    await wait(1050);
    if (!active()) return;
    show("silence");
    if (audio.settings?.jumpscares === "full")
      audio.mix.play("breath", { bus: "cinematic", gain: 0.15 });
    await wait(850);
    if (!active()) return;
    if (audio.settings?.jumpscares !== "off") {
      show("lunge");
      if (audio.settings?.jumpscares === "full")
        audio.mix.play("impact", { bus: "jumpscare", gain: 0.28 });
      await say(
        audio.settings?.clean === false ? "ending-round" : "ending-round-clean",
        9,
      );
      if (!active()) return;
      await say(
        audio.settings?.clean === false ? "ending-panic" : "ending-panic-clean",
      );
      if (!active()) return;
      audio.mix.play("tear", { bus: "cinematic", gain: 0.26 });
    }
    if (!active()) return;
    show("outro");
    audio.mix.music(endingMusic.outro);
    await say("ending-cancelled");
    if (active()) complete();
  };
  void sequence();
  return () => {
    abort.abort();
    audio.cancel();
    audio.mix.music();
  };
}
