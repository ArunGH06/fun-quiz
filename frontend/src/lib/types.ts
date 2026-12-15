export type AvatarConfig = Record<string, string>; // DiceBear avataaars options (see avatar.ts)

export interface OptionView { index: number; text: string; }
export interface LeaderRow {
  rank: number; player_id: string; name: string;
  avatar_config: AvatarConfig; total_score: number; streak: number;
}
interface Base { pin: string; quiz_title: string; }

export type Snapshot =
  | (Base & { phase: "lobby"; players: { name: string; avatar_config: AvatarConfig }[] })
  | (Base & { phase: "question_active"; question: { index: number; total: number; text: string; time_limit_ms: number; options: OptionView[] }; remaining_ms: number; you?: { answered: boolean } })
  | (Base & { phase: "question_reveal"; question_index: number; correct_option_index: number; distribution: number[]; you?: { correct: boolean; points_awarded: number; total_score: number; rank: number } })
  | (Base & { phase: "leaderboard"; leaderboard: LeaderRow[]; you?: { rank: number } })
  | (Base & { phase: "final_podium"; leaderboard: LeaderRow[]; podium: LeaderRow[]; you?: { rank: number } })
  | (Base & { phase: "ended" });

export type Phase = Snapshot["phase"];

/** Payload of a `reaction:new` event. Ephemeral — never part of Snapshot. */
export interface LiveReaction {
  player_id: string;
  name: string;
  avatar_config: AvatarConfig;
  emoji: string;
}

/** A reaction currently animating on the host screen. */
export interface ActiveReaction extends LiveReaction {
  /** Unique per arrival — the same player may send the same emoji twice. */
  key: string;
  /** Horizontal spawn position, 0-100. */
  xPct: number;
}
