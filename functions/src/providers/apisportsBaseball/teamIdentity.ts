/**
 * API-SPORTS baseball team ID → canonical NPB team ID.
 *
 * Empty until the dry-run lists the provider's NPB teams and a person
 * confirms each row (see scripts/fetchNpbGamesFromApiSports.js, which
 * proposes rows by exact English name only). Never matched fuzzily at sync
 * time: an unmapped team rejects the game.
 */
const INTERNAL_NPB_TEAM_BY_APISPORTS_ID: Readonly<Record<string, string>> = Object.freeze({});

/** The 12 canonical IDs in scripts/data/npbTeams.js. */
export const NPB_CANONICAL_TEAM_IDS: readonly string[] = Object.freeze([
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

export function internalNpbTeamIdForApiSportsTeam(
  apiSportsTeamId: number | string,
  table: Readonly<Record<string, string>> = INTERNAL_NPB_TEAM_BY_APISPORTS_ID
): string | undefined {
  const id = table[String(apiSportsTeamId)];
  return id && NPB_CANONICAL_TEAM_IDS.includes(id) ? id : undefined;
}

/** Throws when a table maps two provider IDs to one club or names an unknown club. */
export function validateNpbTeamTable(table: Readonly<Record<string, string>>): void {
  const seen = new Map<string, string>();
  for (const [providerId, teamId] of Object.entries(table)) {
    if (!/^\d+$/.test(providerId)) throw new Error(`Provider team ID must be numeric: ${providerId}`);
    if (!NPB_CANONICAL_TEAM_IDS.includes(teamId)) throw new Error(`Unknown NPB team ID: ${teamId}`);
    const previous = seen.get(teamId);
    if (previous) throw new Error(`${teamId} is mapped from both ${previous} and ${providerId}`);
    seen.set(teamId, providerId);
  }
}

export function committedNpbTeamTable(): Readonly<Record<string, string>> {
  return INTERNAL_NPB_TEAM_BY_APISPORTS_ID;
}
