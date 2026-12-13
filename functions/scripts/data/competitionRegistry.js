/**
 * competitionRegistry.js
 *
 * Data-only registry for competition team master modules.
 *
 * This module must not initialize Firebase Admin SDK, read serviceAccountKey,
 * write files, or write Firestore.
 */

'use strict';

const {
  J1_COMPETITION_KEY,
  J1_LEAGUE_ID,
  J1_COUNTRY,
  J1_DATA_SOURCE_KEY,
  J1_SPORT_TYPE,
  j1Teams,
  j1TeamsTodo,
} = require('./j1Teams');
const {
  J2_COMPETITION_KEY,
  J2_LEAGUE_ID,
  J2_COUNTRY,
  J2_DATA_SOURCE_KEY,
  J2_SPORT_TYPE,
  j2Teams,
  j2TeamsTodo,
} = require('./j2Teams');
const {
  J3_COMPETITION_KEY,
  J3_LEAGUE_ID,
  J3_COUNTRY,
  J3_DATA_SOURCE_KEY,
  J3_SPORT_TYPE,
  j3Teams,
  j3TeamsTodo,
} = require('./j3Teams');
const {
  PREMIER_COMPETITION_KEY,
  PREMIER_LEAGUE_ID,
  PREMIER_COUNTRY,
  PREMIER_DATA_SOURCE_KEY,
  PREMIER_SPORT_TYPE,
  premierTeams,
  premierTeamsTodo,
} = require('./premierTeams');
const {
  NPB_COMPETITION_KEY,
  NPB_LEAGUE_ID,
  NPB_COUNTRY,
  NPB_DATA_SOURCE_KEY,
  NPB_SPORT_TYPE,
  npbTeams,
  npbTeamsTodo,
} = require('./npbTeams');

const competitionTeamDataByKey = {
  [J1_COMPETITION_KEY]: {
    competition: {
      competitionKey: J1_COMPETITION_KEY,
      leagueId: J1_LEAGUE_ID,
      displayNameJa: 'Jリーグ',
      displayNameEn: 'J.League',
      sportCategory: 'football',
      sportType: J1_SPORT_TYPE,
      country: J1_COUNTRY,
      dataSourceKey: J1_DATA_SOURCE_KEY,
      externalLeagueId: 98,
      requiredTeamFields: ['externalTeamId', 'logoUrl'],
    },
    teams: j1Teams,
    teamsTodo: j1TeamsTodo,
  },
  [J2_COMPETITION_KEY]: {
    competition: {
      competitionKey: J2_COMPETITION_KEY,
      leagueId: J2_LEAGUE_ID,
      displayNameJa: 'J2リーグ',
      displayNameEn: 'J2 League',
      sportCategory: 'football',
      sportType: J2_SPORT_TYPE,
      country: J2_COUNTRY,
      dataSourceKey: J2_DATA_SOURCE_KEY,
      requiredTeamFields: ['externalTeamId', 'logoUrl'],
    },
    teams: j2Teams,
    teamsTodo: j2TeamsTodo,
  },
  [J3_COMPETITION_KEY]: {
    competition: {
      competitionKey: J3_COMPETITION_KEY,
      leagueId: J3_LEAGUE_ID,
      displayNameJa: 'J3リーグ',
      displayNameEn: 'J3 League',
      sportCategory: 'football',
      sportType: J3_SPORT_TYPE,
      country: J3_COUNTRY,
      dataSourceKey: J3_DATA_SOURCE_KEY,
      requiredTeamFields: ['externalTeamId', 'logoUrl'],
    },
    teams: j3Teams,
    teamsTodo: j3TeamsTodo,
  },
  [PREMIER_COMPETITION_KEY]: {
    competition: {
      competitionKey: PREMIER_COMPETITION_KEY,
      leagueId: PREMIER_LEAGUE_ID,
      displayNameJa: 'プレミアリーグ',
      displayNameEn: 'Premier League',
      sportCategory: 'football',
      sportType: PREMIER_SPORT_TYPE,
      country: PREMIER_COUNTRY,
      dataSourceKey: PREMIER_DATA_SOURCE_KEY,
      requiredTeamFields: [],
    },
    teams: premierTeams,
    teamsTodo: premierTeamsTodo,
  },
  [NPB_COMPETITION_KEY]: {
    competition: {
      competitionKey: NPB_COMPETITION_KEY,
      leagueId: NPB_LEAGUE_ID,
      displayNameJa: 'NPB',
      displayNameEn: 'Nippon Professional Baseball',
      sportCategory: 'baseball',
      sportType: NPB_SPORT_TYPE,
      country: NPB_COUNTRY,
      dataSourceKey: NPB_DATA_SOURCE_KEY,
      // No provider is chosen, so provider IDs and logos are not required.
      requiredTeamFields: [],
    },
    teams: npbTeams,
    teamsTodo: npbTeamsTodo,
  },
};

function getCompetitionTeamData(competitionKey) {
  const data = competitionTeamDataByKey[competitionKey];
  if (!data) {
    throw new Error(
      `Unknown competitionKey: ${competitionKey}. Available keys: ${listCompetitionKeys().join(', ')}`
    );
  }
  return data;
}

/** Every confirmed team ID across all registered competitions. */
function listConfirmedTeamIds() {
  const ids = new Set();
  for (const { teams } of Object.values(competitionTeamDataByKey)) {
    for (const team of teams) {
      if (team && team.status === 'confirmed' && typeof team.id === 'string' && team.id.trim()) {
        ids.add(team.id);
      }
    }
  }
  return ids;
}

function listCompetitionKeys() {
  return Object.keys(competitionTeamDataByKey);
}

module.exports = {
  getCompetitionTeamData,
  listCompetitionKeys,
  listConfirmedTeamIds,
};
