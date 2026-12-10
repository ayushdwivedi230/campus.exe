export type Outcome = "completed" | "cancelled" | "unavailable" | "failed";
export type Placement = "rewarded" | "interstitial";
export interface AdAdapter {
  initialize(): Promise<void>;
  available(placement: Placement): boolean;
  show(placement: Placement, signal: AbortSignal): Promise<Outcome>;
}
export interface BreakContext {
  screen: "results" | "playing" | "cinematic" | "menu";
  adultOptIn: boolean;
  adFree: boolean;
  requestedReward: boolean;
  suspend(): () => void;
}
export class AdBreaks {
  private active = false;
  private last = -Infinity;
  constructor(
    private provider: AdAdapter,
    private now = Date.now,
  ) {}
  async request(
    placement: Placement,
    context: BreakContext,
    signal: AbortSignal,
  ): Promise<Outcome> {
    if (
      this.active ||
      context.screen !== "results" ||
      !context.adultOptIn ||
      context.adFree ||
      (placement === "rewarded" && !context.requestedReward) ||
      this.now() - this.last < 300000 ||
      !this.provider.available(placement)
    )
      return "unavailable";
    if (signal.aborted) return "cancelled";
    this.active = true;
    let restore: (() => void) | undefined;
    let cancel: (() => void) | undefined;
    try {
      restore = context.suspend();
      this.last = this.now();
      const cancellation = new Promise<Outcome>((resolve) => {
        cancel = () => resolve("cancelled");
        signal.addEventListener("abort", cancel, { once: true });
        if (signal.aborted) cancel();
      });
      const outcome = await Promise.race([
        cancellation,
        this.provider.show(placement, signal),
      ]);
      return signal.aborted ? "cancelled" : outcome;
    } catch {
      return "failed";
    } finally {
      if (cancel) signal.removeEventListener("abort", cancel);
      this.active = false;
      restore?.();
    }
  }
}
// Development only. No tracking, purchase flow or revenue events.
export function developmentMock(result: Outcome): AdAdapter {
  return {
    initialize: async () => {},
    available: () => import.meta.env.DEV,
    show: async (_, signal) => (signal.aborted ? "cancelled" : result),
  };
}
