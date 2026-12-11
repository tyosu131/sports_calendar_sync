const test = require('node:test');
const assert = require('node:assert/strict');
const {
  competitionSeasonProfiles,
  findCompetitionSeasonProfileForLeague,
  japanCalendarDate,
} = require('../lib/config/competitionSeasons');

const j1 = {competitionKey: 'football_j1', externalLeagueId: 98};
const special = competitionSeasonProfiles.find(
  profile => profile.competitionSeasonKey === 'football_j1_2026_hyakunen');

test('a date inside the 2026 special league selects that profile', () => {
  assert.equal(findCompetitionSeasonProfileForLeague(j1, new Date('2026-04-01T03:00:00Z')), special);
});

test('window edges are inclusive Japan calendar dates', () => {
  // 2026-02-05T15:00Z is 2026-02-06 00:00 JST, the first day.
  assert.equal(findCompetitionSeasonProfileForLeague(j1, new Date('2026-02-05T15:00:00Z')), special);
  assert.equal(findCompetitionSeasonProfileForLeague(j1, new Date('2026-02-05T14:59:59Z')), undefined);
  // 2026-06-07T14:59Z is still 2026-06-07 JST, the last day.
  assert.equal(findCompetitionSeasonProfileForLeague(j1, new Date('2026-06-07T14:59:59Z')), special);
  assert.equal(findCompetitionSeasonProfileForLeague(j1, new Date('2026-06-07T15:00:00Z')), undefined);
});

test('an ended season is never reused for a later sync', () => {
  assert.equal(findCompetitionSeasonProfileForLeague(j1, new Date('2026-12-11T03:00:00Z')), undefined);
});

test('league filters and missing input still fail closed', () => {
  const during = new Date('2026-04-01T03:00:00Z');
  assert.equal(findCompetitionSeasonProfileForLeague({}, during), undefined);
  assert.equal(findCompetitionSeasonProfileForLeague({competitionKey: 'football_j2'}, during), undefined);
  assert.equal(findCompetitionSeasonProfileForLeague({externalLeagueId: 99}, during), undefined);
  assert.equal(findCompetitionSeasonProfileForLeague({externalLeagueId: 98}, during), special);
});

test('overlapping windows for one league are treated as a data error', () => {
  const overlap = {...special, competitionSeasonKey: 'football_j1_overlap', startDate: '2026-05-01', endDate: '2026-12-31'};
  const profiles = [special, overlap];
  assert.equal(findCompetitionSeasonProfileForLeague(j1, new Date('2026-05-10T03:00:00Z'), profiles), undefined);
  assert.equal(findCompetitionSeasonProfileForLeague(j1, new Date('2026-09-10T03:00:00Z'), profiles), overlap);
});

test('Japan calendar date conversion', () => {
  assert.equal(japanCalendarDate(new Date('2026-12-10T15:00:00Z')), '2026-12-11');
  assert.equal(japanCalendarDate(new Date('2026-12-10T14:59:59Z')), '2026-12-10');
  assert.throws(() => japanCalendarDate(new Date('invalid')), /Invalid sync date/);
});
