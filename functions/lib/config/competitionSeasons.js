"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.competitionSeasonProfiles = exports.CURRENT_J1_COMPETITION_SEASON_KEY = void 0;
exports.findCompetitionSeasonProfileForLeague = findCompetitionSeasonProfileForLeague;
exports.japanCalendarDate = japanCalendarDate;
exports.CURRENT_J1_COMPETITION_SEASON_KEY = "football_j1_2026_hyakunen";
exports.competitionSeasonProfiles = [
    {
        competitionKey: "football_j1",
        competitionSeasonKey: exports.CURRENT_J1_COMPETITION_SEASON_KEY,
        displayNameJa: "明治安田Ｊ１百年構想リーグ",
        displayNameEn: "MEIJI YASUDA J1 100 YEAR VISION LEAGUE",
        externalLeagueId: 98,
        apiSeason: 2026,
        apiAccessibleOnCurrentPlan: false,
        startDate: "2026-02-06",
        endDate: "2026-06-07",
        status: "active",
    },
];
/**
 * Returns the profile for a league whose season window covers `now`.
 *
 * The window is compared as a Japan calendar date (inclusive), because the
 * profile dates are J.League schedule dates. When no profile covers the date
 * the result is `undefined`: sync must skip rather than fall back to an ended
 * or not-yet-started season (for example the 2026 special league after
 * 2026-06-07). A competition with two overlapping windows is a data error and
 * also returns `undefined`.
 */
function findCompetitionSeasonProfileForLeague(params, now = new Date(), profiles = exports.competitionSeasonProfiles) {
    if (params.competitionKey === undefined && params.externalLeagueId === undefined) {
        return undefined;
    }
    const today = japanCalendarDate(now);
    const matches = profiles.filter((profile) => {
        const competitionKeyMatches = params.competitionKey === undefined ||
            profile.competitionKey === params.competitionKey;
        const externalLeagueIdMatches = params.externalLeagueId === undefined ||
            profile.externalLeagueId === params.externalLeagueId;
        return competitionKeyMatches && externalLeagueIdMatches &&
            profile.startDate <= today && today <= profile.endDate;
    });
    return matches.length === 1 ? matches[0] : undefined;
}
/** YYYY-MM-DD in Asia/Tokyo (UTC+9, no daylight saving). */
function japanCalendarDate(now) {
    if (Number.isNaN(now.getTime()))
        throw new Error("Invalid sync date");
    return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
//# sourceMappingURL=competitionSeasons.js.map