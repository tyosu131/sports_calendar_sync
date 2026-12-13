import { Timestamp } from "firebase-admin/firestore";
import { DateTime } from "luxon";
import { CompetitionKey, GameDoc } from "../types";
import { toJstStorageString } from "../utils/timezone";
import { ApiSportsBaseballGame } from "../providers/apisportsBaseball/apiClient";
import { apiSportsBaseballGameStatus } from "../providers/apisportsBaseball/statusPolicy";

export const APISPORTS_BASEBALL_SOURCE_PROVIDER = "apisports_baseball";

export interface ApiSportsBaseballAdapterContext {
  competitionKey: CompetitionKey;
  competitionSeasonKey: string;
  leagueId: string;
  /** Explicit provider → canonical table lookup. */
  teamIdForProvider: (providerTeamId: number) => string | undefined;
  teamNameJa: (teamId: string) => string | undefined;
}

export type ApiSportsBaseballRejectReason =
  | "unsupported_status"
  | "unmapped_team"
  | "missing_team_name"
  | "invalid_start_time";

export type ApiSportsBaseballAdaptResult =
  | { ok: true; docId: string; game: GameDoc }
  | { ok: false; reason: ApiSportsBaseballRejectReason; detail: string };

/**
 * One document per provider game ID, never date + home + away, so both games
 * of a doubleheader stay separate.
 */
export function stableNpbGameDocId(providerGameId: string): string {
  if (!/^\d+$/.test(providerGameId)) throw new Error(`Invalid provider game ID: ${providerGameId}`);
  return `baseball_npb_${providerGameId}`;
}

/** Start instant from the provider; both fields must agree when both exist. */
export function apiSportsBaseballStartUtc(game: ApiSportsBaseballGame): DateTime | undefined {
  const fromTimestamp = game.timestamp !== undefined ? DateTime.fromSeconds(game.timestamp, { zone: "utc" }) : undefined;
  const hasOffset = /(Z|[+-]\d{2}:?\d{2})$/.test(game.date);
  const fromDate = hasOffset ? DateTime.fromISO(game.date, { setZone: true }).toUTC() : undefined;
  if (fromTimestamp && !fromTimestamp.isValid) return undefined;
  if (fromDate && !fromDate.isValid) return undefined;
  if (fromTimestamp && fromDate && Math.abs(fromTimestamp.toMillis() - fromDate.toMillis()) > 60_000) return undefined;
  return fromTimestamp ?? fromDate;
}

/** API-SPORTS baseball game → canonical GameDoc. Anything unproven is rejected. */
export function adaptApiSportsBaseballGame(
  game: ApiSportsBaseballGame,
  context: ApiSportsBaseballAdapterContext
): ApiSportsBaseballAdaptResult {
  const status = apiSportsBaseballGameStatus(game.status.short);
  if (!status) return { ok: false, reason: "unsupported_status", detail: game.status.short };

  const homeTeamId = context.teamIdForProvider(game.homeTeam.id);
  const awayTeamId = context.teamIdForProvider(game.awayTeam.id);
  if (!homeTeamId || !awayTeamId) {
    const missing = [!homeTeamId ? game.homeTeam : undefined, !awayTeamId ? game.awayTeam : undefined]
      .filter((team) => team !== undefined)
      .map((team) => `${team!.id} ${team!.name}`);
    return { ok: false, reason: "unmapped_team", detail: missing.join(", ") };
  }
  const homeTeamNameJa = context.teamNameJa(homeTeamId);
  const awayTeamNameJa = context.teamNameJa(awayTeamId);
  if (!homeTeamNameJa || !awayTeamNameJa) {
    return { ok: false, reason: "missing_team_name", detail: `${homeTeamId} / ${awayTeamId}` };
  }

  const start = apiSportsBaseballStartUtc(game);
  if (!start) return { ok: false, reason: "invalid_start_time", detail: `${game.date} / ${game.timestamp ?? "-"}` };
  const startIso = start.toISO()!;

  const hasScores = typeof game.homeScore === "number" && typeof game.awayScore === "number";
  return {
    ok: true,
    docId: stableNpbGameDocId(game.id),
    game: {
      competitionKey: context.competitionKey,
      competitionSeasonKey: context.competitionSeasonKey,
      sportKey: context.competitionKey,
      leagueId: context.leagueId,
      homeTeamId,
      homeSourceTeamId: String(game.homeTeam.id),
      homeTeamNameJa,
      homeTeamNameEn: game.homeTeam.name,
      homeTeamProviderName: game.homeTeam.name,
      awayTeamId,
      awaySourceTeamId: String(game.awayTeam.id),
      awayTeamNameJa,
      awayTeamNameEn: game.awayTeam.name,
      awayTeamProviderName: game.awayTeam.name,
      startTimeUTC: Timestamp.fromDate(start.toJSDate()),
      startTimeJST: toJstStorageString(startIso),
      timezone: "UTC",
      status,
      ...(hasScores && status !== "scheduled" ? { homeScore: game.homeScore!, awayScore: game.awayScore! } : {}),
      broadcastPlatforms: [],
      sourceProvider: APISPORTS_BASEBALL_SOURCE_PROVIDER,
      sourceFixtureId: game.id,
    },
  };
}
