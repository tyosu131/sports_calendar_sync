"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NPB_CANONICAL_TEAM_IDS = void 0;
exports.internalNpbTeamIdForApiSportsTeam = internalNpbTeamIdForApiSportsTeam;
exports.validateNpbTeamTable = validateNpbTeamTable;
exports.committedNpbTeamTable = committedNpbTeamTable;
/**
 * API-SPORTS baseball team ID → canonical NPB team ID.
 *
 * Empty until the dry-run lists the provider's NPB teams and a person
 * confirms each row (see scripts/fetchNpbGamesFromApiSports.js, which
 * proposes rows by exact English name only). Never matched fuzzily at sync
 * time: an unmapped team rejects the game.
 */
const INTERNAL_NPB_TEAM_BY_APISPORTS_ID = Object.freeze({});
/** The 12 canonical IDs in scripts/data/npbTeams.js. */
exports.NPB_CANONICAL_TEAM_IDS = Object.freeze([
    "hanshin_tigers",
    "yokohama_dena_baystars",
    "yomiuri_giants",
    "chunichi_dragons",
    "hiroshima_toyo_carp",
    "tokyo_yakult_swallows",
    "fukuoka_softbank_hawks",
    "hokkaido_nippon_ham_fighters",
    "orix_buffaloes",
    "tohoku_rakuten_golden_eagles",
    "saitama_seibu_lions",
    "chiba_lotte_marines",
]);
function internalNpbTeamIdForApiSportsTeam(apiSportsTeamId, table = INTERNAL_NPB_TEAM_BY_APISPORTS_ID) {
    const id = table[String(apiSportsTeamId)];
    return id && exports.NPB_CANONICAL_TEAM_IDS.includes(id) ? id : undefined;
}
/** Throws when a table maps two provider IDs to one club or names an unknown club. */
function validateNpbTeamTable(table) {
    const seen = new Map();
    for (const [providerId, teamId] of Object.entries(table)) {
        if (!/^\d+$/.test(providerId))
            throw new Error(`Provider team ID must be numeric: ${providerId}`);
        if (!exports.NPB_CANONICAL_TEAM_IDS.includes(teamId))
            throw new Error(`Unknown NPB team ID: ${teamId}`);
        const previous = seen.get(teamId);
        if (previous)
            throw new Error(`${teamId} is mapped from both ${previous} and ${providerId}`);
        seen.set(teamId, providerId);
    }
}
function committedNpbTeamTable() {
    return INTERNAL_NPB_TEAM_BY_APISPORTS_ID;
}
//# sourceMappingURL=teamIdentity.js.map