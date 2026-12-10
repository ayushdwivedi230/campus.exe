import { characterPath, voiceCharacters } from "../game/characters";
import { useEffect, useRef } from "react";
import type { Subtitle, VoicePlayer } from "../audio/voice";

export function VoiceCaption({
  caption,
  player,
  size,
}: {
  caption: Subtitle;
  player: VoicePlayer;
  size: number;
}) {
  const portrait = useRef<HTMLSpanElement>(null);
  const character = voiceCharacters[caption.role];
  const text = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let frame = 0;
    const animate = () => {
      portrait.current?.style.setProperty("--mouth", String(player.sample()));
      text.current?.style.setProperty(
        "--spoken",
        player.position() * 100 + "%",
      );
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [player]);
  return (
    <div
      className="voice-caption"
      data-speaker={caption.role}
      aria-live="polite"
      style={{ fontSize: size + "rem" }}
    >
      {character && (
        <span className="voice-portrait" aria-hidden="true" ref={portrait}>
          <img src={characterPath(character, "portrait")} alt="" />
          <img
            className="portrait-talk"
            src={characterPath(character, "talk")}
            alt=""
          />
        </span>
      )}
      <div>
        <strong>{caption.speaker}</strong>
        <span className={caption.fallback ? "" : "spoken-text"} ref={text}>
          {caption.text}
        </span>
      </div>
    </div>
  );
}
