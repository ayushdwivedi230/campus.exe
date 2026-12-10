import type { CampaignSave } from "../core/services";
import type { Snapshot } from "../core/model";
export interface ProgressPayload {
  schema: 1;
  campaign: CampaignSave;
  stats: Pick<Snapshot, "level" | "collected">;
}
// A future Express adapter can persist this payload in PostgreSQL.
export interface ProgressService {
  getProgress(profileId: string): Promise<ProgressPayload | null>;
  putProgress(profileId: string, payload: ProgressPayload): Promise<void>;
}
