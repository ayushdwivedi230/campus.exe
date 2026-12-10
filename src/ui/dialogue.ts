import type { Bus } from "../core/model";
export function listenDialogue(
  bus: Bus,
  channel: "line" | "scare",
  show: (text: string) => void,
  duration: number,
) {
  let timer: ReturnType<typeof setTimeout>;
  const unsubscribe = bus.on(channel, (text) => {
    clearTimeout(timer);
    show(text);
    timer = setTimeout(() => show(""), duration);
  });
  return () => {
    unsubscribe();
    clearTimeout(timer);
  };
}
