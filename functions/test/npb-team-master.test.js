'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  NPB_CENTRAL_TEAM_IDS,
  NPB_PACIFIC_TEAM_IDS,
  npbTeams,
  npbTeamsTodo,
} = require('../scripts/data/npbTeams');
const {
  getCompetitionTeamData,
  listCompetitionKeys,
  listConfirmedTeamIds,
} = require('../scripts/data/competitionRegistry');
const {
  NPB_2026_SEASON_KEY,
  competitionSeasonMemberships,
} = require('../scripts/data/competitionSeasonMemberships');
const { toTeamDoc, validateTeamsArray } = require('../scripts/teamMasterContract');
const {
  verifyCompetitionSeasonMemberships,
} = require('../scripts/verifyCompetitionSeasonMemberships');
const {
  isWriteCandidate,
  toMembershipPayload,
  validateSeasons,
} = require('../scripts/seedCompetitionSeasonMemberships');

function npb2026() {
  const found = competitionSeasonMemberships.find(
    (membership) => membership.competitionSeasonKey === NPB_2026_SEASON_KEY,
  );
  assert.ok(found, `${NPB_2026_SEASON_KEY} must exist`);
  return found;
}

test('NPB team master lists the 12 first-team clubs once', () => {
  assert.equal(npbTeams.length, 12);
  assert.equal(new Set(npbTeams.map((team) => team.id)).size, 12);
  assert.deepEqual(npbTeamsTodo, []);
  assert.deepEqual(
    npbTeams.map((team) => team.id).sort(),
    [...NPB_CENTRAL_TEAM_IDS, ...NPB_PACIFIC_TEAM_IDS].sort(),
  );
});

test('NPB rows carry no provider ID or logo until a provider is chosen', () => {
  for (const team of npbTeams) {
    assert.equal(Object.hasOwn(team, 'externalTeamId'), false, team.id);
    assert.equal(Object.hasOwn(team, 'logoUrl'), false, team.id);
    assert.equal(team.status, 'confirmed');
  }
});

test('baseball_npb is registered and its rows pass the team master contract', () => {
  assert.ok(listCompetitionKeys().includes('baseball_npb'));
  const { competition, teams } = getCompetitionTeamData('baseball_npb');
  assert.equal(competition.sportCategory, 'baseball');
  assert.deepEqual(competition.requiredTeamFields, []);
  validateTeamsArray(teams, competition);

  const doc = toTeamDoc({ competition, team: teams[0] });
  assert.equal(doc.competitionKey, 'baseball_npb');
  assert.equal(doc.sportType, 'baseball');
  assert.equal(Object.hasOwn(doc, 'logoUrl'), false);
  assert.equal(Object.hasOwn(doc, 'externalTeamId'), false);
});

test('NPB short names are searchable', () => {
  const { competition, teams } = getCompetitionTeamData('baseball_npb');
  const keywordsFor = (id) =>
    toTeamDoc({ competition, team: teams.find((team) => team.id === id) })
      .searchKeywords;
  assert.ok(keywordsFor('yomiuri_giants').includes('巨人'));
  assert.ok(keywordsFor('hokkaido_nippon_ham_fighters').includes('日本ハム'));
  assert.ok(keywordsFor('tohoku_rakuten_golden_eagles').includes('楽天'));
});

test('team IDs do not collide across sports', () => {
  const footballIds = ['football_j1', 'football_j2', 'football_j3', 'football_premier']
    .flatMap((key) => getCompetitionTeamData(key).teams.map((team) => team.id));
  for (const team of npbTeams) {
    assert.equal(footballIds.includes(team.id), false, team.id);
  }
  assert.ok(listConfirmedTeamIds().has('chiba_lotte_marines'));
});

test('NPB 2026 membership splits Central and Pacific six and six', () => {
  const membership = npb2026();
  assert.equal(membership.competitionKey, 'baseball_npb');
  assert.equal(membership.membershipType, 'league');
  assert.deepEqual(
    membership.groups.map((group) => [group.groupKey, group.teamIds.length]),
    [['central', 6], ['pacific', 6]],
  );
  const all = membership.groups.flatMap((group) => group.teamIds);
  assert.equal(new Set(all).size, 12);
});

test('NPB 2026 membership stays review until a human approves it', () => {
  const membership = npb2026();
  assert.equal(membership.status, 'review');
  assert.equal(membership.seedable, false);

  const { failures, profiles } = validateSeasons({ seasonKey: NPB_2026_SEASON_KEY });
  assert.deepEqual(failures, []);
  assert.equal(profiles.length, 1);
  assert.equal(profiles[0].allConfirmedTeamMaster, true);
  assert.equal(isWriteCandidate(profiles[0]), false);

  const payload = toMembershipPayload(membership);
  assert.equal(payload.groups.length, 2);
  assert.equal(Object.hasOwn(payload, 'memberTeamIds'), false);
});

test('verify passes with the NPB membership in place', () => {
  const result = verifyCompetitionSeasonMemberships();
  assert.deepEqual(result.failures, []);
});

test('verify rejects an NPB membership naming an unknown club', () => {
  const broken = {
    ...npb2026(),
    groups: [
      { groupKey: 'central', displayNameJa: 'セントラル・リーグ', teamIds: ['not_a_club'] },
    ],
    teamIdStatuses: { not_a_club: 'confirmed_team_master' },
  };
  const result = verifyCompetitionSeasonMemberships({}, { seasons: [broken] });
  assert.ok(result.failures.length > 0);
});
