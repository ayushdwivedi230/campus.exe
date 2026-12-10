import { read, write } from "./storage";
import { levelIds, saveSlot, levels, preview } from "../levels/campaign";
import type { Ledger } from "../content/logic";
export interface CampaignSave {
  version: 1 | 2;
  level: number;
  levelId?: string;
  checkpoint: boolean;
  checkpointId?: string;
  claimed: number[];
  complete: boolean;
  script?: Ledger;
  itemIds?: string[];
  contentVersion?: string;
  elapsed?: number;
  deaths?: number;
  attendance?: number;
}
export interface CampaignRepository {
  load(): CampaignSave;
  save(s: CampaignSave): void;
}
const blank = (level: number): CampaignSave => ({
  version: 2,
  level,
  checkpoint: false,
  claimed: [],
  complete: false,
});
let volatile = blank(0);
export const campaign: CampaignRepository = {
  load() {
    const s = preview ? volatile : read<Partial<CampaignSave>>(saveSlot, {});
    const id =
      s.levelId ??
      (saveSlot === "save"
        ? ["roll-call", "lunch-run", "final-bell"][s.level ?? 0]
        : levelIds[s.level ?? 0]);
    const level = levelIds.indexOf(id ?? "");
    if (level < 0) return blank(0);
    const doc = levels[level]?.document;
    let claimed = Array.isArray(s.claimed)
      ? s.claimed.filter(Number.isInteger)
      : [];
    if (doc && s.itemIds && doc.entities.some((e) => e.kind === "item"))
      claimed = doc.entities
        .filter((e) => e.kind === "item")
        .flatMap((e, i) => (s.itemIds!.includes(e.id) ? [i] : []));
    return {
      ...blank(level),
      ...s,
      version: 2,
      level,
      claimed,
      checkpoint:
        s.checkpoint === true &&
        (!s.checkpointId ||
          !doc ||
          doc.entities.some(
            (e) => e.kind === "checkpoint" && e.id === s.checkpointId,
          )),
      complete: s.complete === true,
    };
  },
  save(s) {
    const doc = levels[s.level]?.document;
    const next = {
      ...s,
      version: 2 as const,
      levelId: levelIds[s.level],
      contentVersion: doc?.version,
      itemIds: doc?.entities
        .filter((e) => e.kind === "item")
        .filter((_, i) => s.claimed.includes(i))
        .map((e) => e.id),
    };
    if (preview) volatile = next;
    else {
      write(saveSlot, next);
      write(saveSlot + "." + next.levelId, next);
    }
  },
};
export function selectLevel(index: number) {
  if (campaign.load().level !== index) {
    const saved = read<CampaignSave | undefined>(
      saveSlot + "." + levelIds[index],
      undefined,
    );
    campaign.save(saved ? { ...saved, level: index } : blank(index));
  }
}
