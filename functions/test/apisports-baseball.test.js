'use strict';

// All provider payloads in this file are SYNTHETIC. No real API-SPORTS
// response has been seen yet (no key as of 2026-12-14); the dry-run script
// is how the shapes and codes get confirmed.

const assert = require('node:assert/strict');
const path = require('node:path');
const { test } = require('node:test');
const {
  ApiSportsBaseballClient, ApiSportsBaseballError, APISPORTS_BASEBALL_BASE_URL, parseGames,
} = require('../lib/providers/apisportsBaseball/apiClient');
const {
  apiSportsBaseballGameStatus, APISPORTS_BASEBALL_STATUS_TABLE_VERIFIED,
} = require('../lib/providers/apisportsBaseball/statusPolicy');
const {
  NPB_CANONICAL_TEAM_IDS, committedNpbTeamTable, internalNpbTeamIdForApiSportsTeam, validateNpbTeamTable,
} = require('../lib/providers/apisportsBaseball/teamIdentity');
const {
  adaptApiSportsBaseballGame, stableNpbGameDocId, APISPORTS_BASEBALL_SOURCE_PROVIDER,
} = require('../lib/adapters/apisportsBaseballAdapter');
const dryRun = require('../scripts/fetchNpbGamesFromApiSports');
const { npbTeams } = require('../scripts/data/npbTeams');

const TABLE = { 101: 'yomiuri_giants', 102: 'hanshin_tigers' };
const NAMES = new Map(npbTeams.map((team) => [team.id, team.nameJa]));
const context = {
  competitionKey: 'baseball_npb', competitionSeasonKey: 'baseball_npb_2026', leagueId: 'npb',
  teamIdForProvider: (id) => TABLE[String(id)], teamNameJa: (id) => NAMES.get(id),
};

function rawGame(overrides = {}) {
  return {
    id: 5001,
    date: '2026-04-01T09:00:00+00:00',
    timestamp: Date.parse('2026-04-01T09:00:00Z') / 1000,
    status: { short: 'NS', long: 'Not Started' },
    league: { id: 2, name: 'NPB', season: 2026 },
    teams: { home: { id: 101, name: 'Yomiuri Giants' }, away: { id: 102, name: 'Hanshin Tigers' } },
    scores: { home: { total: null }, away: { total: null } },
    ...overrides,
  };
}

const parsed = (raw) => {
  const result = parseGames([raw]);
  assert.equal(result.rejected.length, 0, JSON.stringify(result.rejected));
  return result.games[0];
};

function fakeHttp(data, calls = []) {
  return { calls, get: async (url, config) => { calls.push({ url, config }); return { data }; } };
}

function assertNoExplicitUndefined(value, at = 'game') {
  if (value === null || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    assert.notEqual(child, undefined, `${at}.${key} must not be undefined`);
    assertNoExplicitUndefined(child, `${at}.${key}`);
  }
}

test('client sends the key header to the baseball host and keeps game IDs as strings', async () => {
  const http = fakeHttp({ errors: [], response: [rawGame({ scores: { home: { total: 3 }, away: { total: 2 } } })] });
  const client = new ApiSportsBaseballClient('k', http);
  const { games, rejected } = await client.games({ league: 2, season: 2026 });
  assert.equal(http.calls[0].url, `${APISPORTS_BASEBALL_BASE_URL}/games`);
  assert.equal(http.calls[0].config.headers['x-apisports-key'], 'k');
  assert.deepEqual(http.calls[0].config.params, { league: 2, season: 2026 });
  assert.equal(rejected.length, 0);
  assert.equal(games[0].id, '5001');
  assert.equal(games[0].homeScore, 3);
  assert.equal(games[0].awayScore, 2);
  assert.throws(() => new ApiSportsBaseballClient(''), /key is required/);
});

test('client turns provider errors into typed errors instead of empty results', async () => {
  const cases = [
    [{ errors: { plan: 'Free plans do not have access to this season' }, response: [] }, 'plan_restricted'],
    [{ errors: { token: 'Error/Missing application key' }, response: [] }, 'auth'],
    [{ errors: { requests: 'You have reached the request limit for the day' }, response: [] }, 'rate_limited'],
    [{ errors: { other: 'x' }, response: [] }, 'provider_error'],
    [{ errors: [], response: {} }, 'invalid_response'],
    ['not json', 'invalid_response'],
  ];
  for (const [body, kind] of cases) {
    const client = new ApiSportsBaseballClient('k', fakeHttp(body));
    await assert.rejects(client.games({ league: 2, season: 2026 }), (error) =>
      error instanceof ApiSportsBaseballError && error.kind === kind);
  }
  const throwing = { get: async () => { throw { response: { status: 429 } }; } };
  await assert.rejects(new ApiSportsBaseballClient('k', throwing).teams({ league: 2, season: 2026 }),
    (error) => error.kind === 'rate_limited');
});

test('parser rejects malformed games one by one and keeps the rest', () => {
  const result = parseGames([
    rawGame(),
    rawGame({ id: undefined }),
    rawGame({ status: {} }),
    rawGame({ teams: { home: { id: 101, name: 'A' }, away: { id: 101, name: 'A' } } }),
    rawGame({ scores: { home: { total: -1 }, away: { total: 0 } } }),
  ]);
  assert.equal(result.games.length, 1);
  assert.deepEqual(result.rejected.map((r) => r.index), [1, 2, 3, 4]);
});

test('status table follows the baseball rules and rejects unknown codes', () => {
  assert.equal(APISPORTS_BASEBALL_STATUS_TABLE_VERIFIED, false, 'flip only after a real response confirms the codes');
  assert.equal(apiSportsBaseballGameStatus('NS'), 'scheduled');
  assert.equal(apiSportsBaseballGameStatus('IN7'), 'live');
  assert.equal(apiSportsBaseballGameStatus('INTR'), 'live');
  assert.equal(apiSportsBaseballGameStatus('FT'), 'finished');
  assert.equal(apiSportsBaseballGameStatus('POST'), 'postponed');
  assert.equal(apiSportsBaseballGameStatus('SUSP'), 'postponed');
  assert.equal(apiSportsBaseballGameStatus('CANC'), 'cancelled');
  assert.equal(apiSportsBaseballGameStatus('ABD'), undefined);
  assert.equal(apiSportsBaseballGameStatus('XYZ'), undefined);
  assert.equal(apiSportsBaseballGameStatus('toString'), undefined);
});

test('adapter maps a game to the canonical document shape', () => {
  const result = adaptApiSportsBaseballGame(parsed(rawGame()), context);
  assert.equal(result.ok, true);
  assert.equal(result.docId, 'baseball_npb_5001');
  const { game } = result;
  assertNoExplicitUndefined(game);
  assert.equal(game.homeTeamId, 'yomiuri_giants');
  assert.equal(game.awayTeamId, 'hanshin_tigers');
  assert.equal(game.homeTeamNameJa, '読売ジャイアンツ');
  assert.equal(game.homeSourceTeamId, '101');
  assert.equal(game.startTimeJST, '2026-04-01 18:00');
  assert.equal(game.timezone, 'UTC');
  assert.equal(game.status, 'scheduled');
  assert.equal(game.sourceProvider, APISPORTS_BASEBALL_SOURCE_PROVIDER);
  assert.equal(game.sourceFixtureId, '5001');
  assert.equal('homeScore' in game, false);
});

test('doubleheader games on one day stay two documents', () => {
  const first = adaptApiSportsBaseballGame(parsed(rawGame({ id: 7001 })), context);
  const second = adaptApiSportsBaseballGame(parsed(rawGame({
    id: 7002, date: '2026-04-01T12:00:00+00:00', timestamp: Date.parse('2026-04-01T12:00:00Z') / 1000,
  })), context);
  assert.notEqual(first.docId, second.docId);
  assert.throws(() => stableNpbGameDocId('2026-04-01_giants'), /Invalid provider game ID/);
});

test('adapter rejects unknown status, unmapped clubs and unproven start times', () => {
  const reason = (raw) => adaptApiSportsBaseballGame(parsed(raw), context).reason;
  assert.equal(reason(rawGame({ status: { short: 'ABD' } })), 'unsupported_status');
  assert.equal(reason(rawGame({ teams: { home: { id: 999, name: 'X' }, away: { id: 102, name: 'Hanshin Tigers' } } })), 'unmapped_team');
  assert.equal(reason(rawGame({ timestamp: Date.parse('2026-04-01T10:00:00Z') / 1000 })), 'invalid_start_time');
  assert.equal(reason(rawGame({ timestamp: undefined, date: '2026-04-01T18:00:00' })), 'invalid_start_time');
  const finished = adaptApiSportsBaseballGame(parsed(rawGame({
    status: { short: 'FT' }, scores: { home: { total: 4 }, away: { total: 1 } },
  })), context);
  assert.equal(finished.game.homeScore, 4);
  assert.equal(finished.game.awayScore, 1);
});

test('team table is explicit, empty until confirmed, and validated', () => {
  assert.deepEqual(committedNpbTeamTable(), {});
  assert.deepEqual([...NPB_CANONICAL_TEAM_IDS].sort(), npbTeams.map((team) => team.id).sort());
  assert.equal(internalNpbTeamIdForApiSportsTeam(101, TABLE), 'yomiuri_giants');
  assert.equal(internalNpbTeamIdForApiSportsTeam(1, { 1: 'arsenal' }), undefined);
  assert.doesNotThrow(() => validateNpbTeamTable(TABLE));
  assert.throws(() => validateNpbTeamTable({ 1: 'yomiuri_giants', 2: 'yomiuri_giants' }), /mapped from both/);
  assert.throws(() => validateNpbTeamTable({ 1: 'arsenal' }), /Unknown NPB team/);
});

test('dry-run proposes team rows by exact English name only', () => {
  const proposal = dryRun.proposeTeamTable([
    { id: 1, name: 'Orix Buffaloes' },
    { id: 2, name: 'Yokohama DeNA BayStars' },
    { id: 3, name: 'Nippon Ham Fighters' },
    { id: 4, name: '巨人' },
  ]);
  assert.deepEqual(proposal.table, { 1: 'orix_buffaloes', 2: 'yokohama_dena_baystars' });
  assert.deepEqual(proposal.unmatchedProvider.map((team) => team.id), [3, 4]);
  assert.equal(proposal.missingCanonical.length, 10);
});

test('dry-run picks the top league, reports statuses and doubleheaders, and keeps raw data out of the repo', () => {
  const leagues = [{ id: 2, name: 'NPB', seasons: [] }, { id: 3, name: 'NPB Minor League', seasons: [] }];
  assert.deepEqual(dryRun.pickNpbLeague(leagues).map((l) => l.id), [2]);
  const games = parseGames([
    rawGame({ id: 1 }),
    rawGame({ id: 2, timestamp: Date.parse('2026-04-01T12:00:00Z') / 1000, date: '2026-04-01T12:00:00+00:00' }),
    rawGame({ id: 3, status: { short: 'ABD', long: 'Abandoned' } }),
  ]).games;
  const statuses = dryRun.summarizeStatuses(games);
  assert.deepEqual(statuses.map((s) => [s.code, s.count, s.mappedTo, s.needsDecision]),
    [['NS', 2, 'scheduled', false], ['ABD', 1, null, true]]);
  assert.equal(dryRun.findDoubleheaders(games).length, 1);
  const repoDir = path.resolve(__dirname, '..', '..');
  assert.throws(() => dryRun.resolveOutDir(path.join(repoDir, 'tmp')), /outside the repository/);
  assert.doesNotThrow(() => dryRun.resolveOutDir('/tmp/npb-dryrun-test'));
});

test('dry-run report runs the adapter with the proposed team table', () => {
  const teams = [{ id: 101, name: 'Yomiuri Giants' }, { id: 102, name: 'Hanshin Tigers' }, { id: 103, name: 'Unknown Club' }];
  const parsedGames = parseGames([
    rawGame({ id: 1 }),
    rawGame({ id: 2, status: { short: 'ZZ' } }),
    rawGame({ id: 3, teams: { home: { id: 103, name: 'Unknown Club' }, away: { id: 102, name: 'Hanshin Tigers' } } }),
  ]);
  const report = dryRun.buildReport({ league: { id: 2, name: 'NPB', seasons: [2026] }, teams, parsedGames, season: 2026 });
  assert.deepEqual(report.proposedTeamTable, { 101: 'yomiuri_giants', 102: 'hanshin_tigers' });
  assert.deepEqual(report.adapter.counts, { ok: 1, unsupported_status: 1, unmapped_team: 1 });
  assert.equal(report.gamesWithoutTimestamp, 0);
});
