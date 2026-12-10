import type { Bus, Trigger } from "../core/model";
export class EventDirector {
  private index = 0;
  private nextScare = 0;
  constructor(
    private triggers: Trigger[],
    private bus: Bus,
  ) {}
  enter(x: number) {
    const trigger = this.triggers[this.index];
    if (trigger && x >= trigger.x) {
      this.index++;
      this.bus.emit("line", trigger.line);
      if (trigger.voice) this.bus.emit("voice", trigger.voice);
    }
  }
  encounter(time: number) {
    if (time < this.nextScare) return;
    this.nextScare = time + 10000 + Math.random() * 10000;
    this.bus.emit("scare", "PRESENT, SIR?!");
  }
}
