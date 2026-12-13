"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.APISPORTS_BASEBALL_SOURCE_PROVIDER = void 0;
exports.stableNpbGameDocId = stableNpbGameDocId;
exports.apiSportsBaseballStartUtc = apiSportsBaseballStartUtc;
exports.adaptApiSportsBaseballGame = adaptApiSportsBaseballGame;
const firestore_1 = require("firebase-admin/firestore");
const luxon_1 = require("luxon");
const timezone_1 = require("../utils/timezone");
const statusPolicy_1 = require("../providers/apisportsBaseball/statusPolicy");
exports.APISPORTS_BASEBALL_SOURCE_PROVIDER = "apisports_baseball";
/**
 * One document per provider game ID, never date + home + away, so both games
 * of a doubleheader stay separate.
 */
function stableNpbGameDocId(providerGameId) {
    if (!/^\d+$/.test(providerGameId))
        throw new Error(`Invalid provider game ID: ${providerGameId}`);
    return `baseball_npb_${providerGameId}`;
}
/** Start instant from the provider; both fields must agree when both exist. */
function apiSportsBaseballStartUtc(game) {
    const fromTimestamp = game.timestamp !== undefined ? luxon_1.DateTime.fromSeconds(game.timestamp, { zone: "utc" }) : undefined;
    const hasOffset = /(Z|[+-]\d{2}:?\d{2})$/.test(game.date);
    const fromDate = hasOffset ? luxon_1.DateTime.fromISO(game.date, { setZone: true }).toUTC() : undefined;
    if (fromTimestamp && !fromTimestamp.isValid)
        return undefined;
    if (fromDate && !fromDate.isValid)
        return undefined;
    if (fromTimestamp && fromDate && Math.abs(fromTimestamp.toMillis() - fromDate.toMillis()) > 60000)
        return undefined;
    return fromTimestamp ?? fromDate;
}
/** API-SPORTS baseball game → canonical GameDoc. Anything unproven is rejected. */
function adaptApiSportsBaseballGame(game, context) {
    const status = (0, statusPolicy_1.apiSportsBaseballGameStatus)(game.status.short);
    if (!status)
        return { ok: false, reason: "unsupported_status", detail: game.status.short };
    const homeTeamId = context.teamIdForProvider(game.homeTeam.id);
    const awayTeamId = context.teamIdForProvider(game.awayTeam.id);
    if (!homeTeamId || !awayTeamId) {
        const missing = [!homeTeamId ? game.homeTeam : undefined, !awayTeamId ? game.awayTeam : undefined]
            .filter((team) => team !== undefined)
            .map((team) => `${team.id} ${team.name}`);
        return { ok: false, reason: "unmapped_team", detail: missing.join(", ") };
    }
    const homeTeamNameJa = context.teamNameJa(homeTeamId);
    const awayTeamNameJa = context.teamNameJa(awayTeamId);
    if (!homeTeamNameJa || !awayTeamNameJa) {
        return { ok: false, reason: "missing_team_name", detail: `${homeTeamId} / ${awayTeamId}` };
    }
    const start = apiSportsBaseballStartUtc(game);
    if (!start)
        return { ok: false, reason: "invalid_start_time", detail: `${game.date} / ${game.timestamp ?? "-"}` };
    const startIso = start.toISO();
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
            startTimeUTC: firestore_1.Timestamp.fromDate(start.toJSDate()),
            startTimeJST: (0, timezone_1.toJstStorageString)(startIso),
            timezone: "UTC",
            status,
            ...(hasScores && status !== "scheduled" ? { homeScore: game.homeScore, awayScore: game.awayScore } : {}),
            broadcastPlatforms: [],
            sourceProvider: exports.APISPORTS_BASEBALL_SOURCE_PROVIDER,
            sourceFixtureId: game.id,
        },
    };
}
//# sourceMappingURL=apisportsBaseballAdapter.js.map