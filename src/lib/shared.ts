/* A rehearsal a teammate shared with the team, as the dashboard and the team page show it. */
export type SharedRehearsal = {
  id: string;
  title: string;
  type: string;
  audienceRole: string;
  timeSlotMin: number;
  /** How many people the AI plays in the room. */
  people: number;
  sharedBy: string;
  sharedAt: string;
  /** True when the caller shared it. */
  mine: boolean;
  /** The caller's own rehearsal for this brief: the original, or their copy. Null before they take it. */
  myRehearsalId: string | null;
  /** How many team members finished at least one run. A count only: never who scored what. */
  practised: number;
  youPractised: boolean;
};

export type TeamShared = { teamSize: number; items: SharedRehearsal[] };
