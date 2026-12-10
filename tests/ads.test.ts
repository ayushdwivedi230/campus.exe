import { expect, test, vi } from "vitest";
import { AdBreaks } from "../src/commerce/ads";
test("ad breaks require an eligible results screen and restore audio on failure", async () => {
  const restore = vi.fn();
  const context = {
    screen: "results" as const,
    requestedReward: true,
    adultOptIn: true,
    adFree: false,
    suspend: () => restore,
  };
  const breaks = new AdBreaks({
    initialize: async () => {},
    available: () => true,
    show: async () => {
      throw Error("offline");
    },
  });
  const signal = new AbortController().signal;
  for (const override of [
    { adultOptIn: false },
    { requestedReward: false },
    { adFree: true },
    { screen: "playing" as const },
  ])
    expect(
      await breaks.request("rewarded", { ...context, ...override }, signal),
    ).toBe("unavailable");
  expect(await breaks.request("rewarded", context, signal)).toBe("failed");
  expect(restore).toHaveBeenCalledTimes(1);
  expect(await breaks.request("interstitial", context, signal)).toBe(
    "unavailable",
  );
});
test("cancelling a stalled provider immediately restores the previous game state", async () => {
  const restore = vi.fn();
  const breaks = new AdBreaks({
    initialize: async () => {},
    available: () => true,
    show: () => new Promise(() => {}),
  });
  const controller = new AbortController();
  const result = breaks.request(
    "interstitial",
    {
      screen: "results",
      adFree: false,
      adultOptIn: true,
      requestedReward: false,
      suspend: () => restore,
    },
    controller.signal,
  );
  controller.abort();
  expect(await result).toBe("cancelled");
  expect(restore).toHaveBeenCalledTimes(1);
});
