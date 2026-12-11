'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  JLEAGUE_2026_27_DIVISION_KEYS,
  competitionSeasonMemberships,
} = require('../scripts/data/competitionSeasonMemberships');
const { j1Teams } = require('../scripts/data/j1Teams');
const { j2Teams } = require('../scripts/data/j2Teams');
const { j3Teams } = require('../scripts/data/j3Teams');
const {
  verifyCompetitionSeasonMemberships,
} = require('../scripts/verifyCompetitionSeasonMemberships');
const {
  isWriteCandidate,
  toMembershipPayload,
  validateSeasons,
} = require('../scripts/seedCompetitionSeasonMemberships');

function division(key) {
  const found = competitionSeasonMemberships.find(
    (membership) => membership.competitionSeasonKey === key,
  );
  assert.ok(found, `${key} must exist`);
  return found;
}

test('2026/27 J.LEAGUE divisions list 20 distinct clubs each', () => {
  const expected = {
    football_j1_2026_27: 'football_j1',
    football_j2_2026_27: 'football_j2',
    football_j3_2026_27: 'football_j3',
  };
  assert.deepEqual(JLEAGUE_2026_27_DIVISION_KEYS, Object.keys(expected));

  for (const [key, competitionKey] of Object.entries(expected)) {
    const membership = division(key);
    assert.equal(membership.competitionKey, competitionKey);
    assert.equal(membership.membershipType, 'league');
    assert.equal(membership.seasonYear, 2026);
    assert.equal(membership.memberTeamIds.length, 20);
    assert.equal(new Set(membership.memberTeamIds).size, 20);
    assert.equal(Object.hasOwn(membership, 'groups'), false);
  }
});

test('2026/27 divisions partition every confirmed J.LEAGUE club once', () => {
  const all = JLEAGUE_2026_27_DIVISION_KEYS.flatMap(
    (key) => division(key).memberTeamIds,
  );
  assert.equal(new Set(all).size, 60);

  const confirmed = [...j1Teams, ...j2Teams, ...j3Teams]
    .filter((team) => team.status === 'confirmed')
    .map((team) => team.id);
  assert.deepEqual([...new Set(all)].sort(), [...new Set(confirmed)].sort());
});

test('division membership is not copied from the team master division', () => {
  // Promotion/relegation lives in membership. These clubs changed division
  // for 2026/27 while their stable team document stays the same.
  assert.ok(division('football_j2_2026_27').memberTeamIds.includes('kataller_toyama'));
  assert.equal(j3Teams.some((team) => team.id === 'kataller_toyama'), true);
  assert.ok(division('football_j3_2026_27').memberTeamIds.includes('tochigi_sc'));
  assert.equal(j2Teams.some((team) => team.id === 'tochigi_sc'), true);
});

test('verify passes on the repository membership data', () => {
  const result = verifyCompetitionSeasonMemberships({});
  assert.deepEqual(result.failures, []);
});

test('verify rejects a club listed in two 2026/27 divisions', () => {
  const seasons = competitionSeasonMemberships.map((membership) => {
    if (membership.competitionSeasonKey !== 'football_j2_2026_27') {
      return membership;
    }
    const memberTeamIds = [
      ...membership.memberTeamIds.slice(0, 19),
      'kashima_antlers',
    ];
    return {
      ...membership,
      memberTeamIds,
      teamIdStatuses: Object.fromEntries(
        memberTeamIds.map((id) => [id, 'confirmed_team_master']),
      ),
    };
  });

  const result = verifyCompetitionSeasonMemberships({}, { seasons });
  assert.ok(
    result.failures.some(
      (failure) =>
        failure.teamId === 'kashima_antlers' &&
        /two J\.LEAGUE 2026\/27 divisions/.test(failure.reason),
    ),
    JSON.stringify(result.failures),
  );
});

test('verify rejects a 2026/27 division that is not 20 clubs', () => {
  const seasons = competitionSeasonMemberships.map((membership) => {
    if (membership.competitionSeasonKey !== 'football_j3_2026_27') {
      return membership;
    }
    const memberTeamIds = membership.memberTeamIds.slice(0, 19);
    return {
      ...membership,
      memberTeamIds,
      teamIdStatuses: Object.fromEntries(
        memberTeamIds.map((id) => [id, 'confirmed_team_master']),
      ),
    };
  });

  const result = verifyCompetitionSeasonMemberships({}, { seasons });
  assert.ok(
    result.failures.some(
      (failure) =>
        failure.competitionSeasonKey === 'football_j3_2026_27' &&
        /exactly 20/.test(failure.reason),
    ),
  );
});

test('2026/27 divisions stay review until a human approves them', () => {
  const { failures, profiles } = validateSeasons({ seasonKey: null });
  assert.deepEqual(failures, []);
  for (const key of JLEAGUE_2026_27_DIVISION_KEYS) {
    const membership = division(key);
    assert.equal(membership.status, 'review');
    assert.equal(membership.seedable, false);
    const profile = profiles.find(
      (candidate) => candidate.season.competitionSeasonKey === key,
    );
    assert.ok(profile, `${key} must pass seed validation`);
    assert.equal(isWriteCandidate(profile), false, `${key} must not be written yet`);
  }
});

test('seed preparation accepts flat memberships once approved', () => {
  const approved = { ...division('football_j1_2026_27'), status: 'seedable', seedable: true };
  const { failures, profiles } = validateSeasons({
    seasonKey: null,
    seasons: [approved],
  });
  assert.deepEqual(failures, []);
  assert.equal(profiles.filter(isWriteCandidate).length, 1);
});

test('seed payload writes exactly one membership shape', () => {
  const flat = toMembershipPayload(division('football_j1_2026_27'));
  assert.equal(flat.memberTeamIds.length, 20);
  assert.equal(Object.hasOwn(flat, 'groups'), false);
  assert.equal(
    Object.values(flat).some((value) => value === undefined),
    false,
  );

  const grouped = toMembershipPayload(division('football_j2_j3_2026_hyakunen'));
  assert.equal(grouped.groups.length, 4);
  assert.equal(Object.hasOwn(grouped, 'memberTeamIds'), false);
});
