import { useState } from "react";
import { read } from "../core/storage";
import { achievementRegistry, profile } from "../live/profile";
import { clockText } from "./field-records";

type Result = {
  level: string;
  seconds: number;
  deaths: number;
  seed?: number;
  link?: string;
};
export function ShareResult(result: Result) {
  const [status, setStatus] = useState("");
  const badge =
    achievementRegistry()
      .filter((a) => profile().achievements.includes(a.id))
      .at(-1)?.name ?? "Attendance still pending";
  const nickname =
    read("share-nickname", "").trim().slice(0, 28) || "Anonymous Backbencher";
  async function card() {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 540;
    const pen = canvas.getContext("2d")!;
    pen.fillStyle = "#1a233a";
    pen.fillRect(0, 0, 960, 540);
    pen.fillStyle = "#f8e5ae";
    pen.fillRect(30, 30, 900, 480);
    pen.strokeStyle = "#164d44";
    pen.lineWidth = 3;
    for (let y = 198; y < 499; y += 58) {
      pen.beginPath();
      pen.moveTo(65, y);
      pen.lineTo(895, y);
      pen.stroke();
    }
    pen.fillStyle = "#922d45";
    pen.font = "bold 61px Georgia";
    pen.fillText("Campus.exe", 65, 112, 825);
    pen.fillStyle = "#1a233a";
    pen.font = "bold 39px Georgia";
    pen.fillText(result.level, 65, 178, 825);
    pen.font = "28px system-ui";
    [
      nickname,
      clockText(result.seconds) + "  /  " + result.deaths + " deaths",
      badge,
      result.seed === undefined
        ? "Reality Is Glitched"
        : "Challenge seed " + result.seed,
    ].forEach((line, i) => pen.fillText(line, 65, 240 + i * 58, 825));
    if (result.link) {
      pen.font = "17px system-ui";
      pen.fillText(result.link, 65, 480, 825);
    }
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve),
    );
    if (!blob) throw Error("Could not create result card");
    const href = URL.createObjectURL(blob);
    const anchor = Object.assign(document.createElement("a"), {
      href,
      download: "campus-result.png",
    });
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  return (
    <div className="result-share">
      <button
        onClick={() =>
          void card()
            .then(() => setStatus("Result card downloaded"))
            .catch(() => setStatus("Could not make result card"))
        }
      >
        Download result card
      </button>
      {result.link && (
        <button
          onClick={() =>
            void navigator.clipboard
              .writeText(result.link!)
              .then(() => setStatus("Challenge link copied"))
              .catch(() => setStatus(result.link!))
          }
        >
          Copy challenge link
        </button>
      )}
      {status && <small role="status">{status}</small>}
    </div>
  );
}
