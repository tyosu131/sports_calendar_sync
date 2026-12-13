/**
 * fetchNpbGamesFromApiSports.js
 *
 * Dry run for the NPB game data source (API-SPORTS API-BASEBALL).
 * Read-only: it does not initialize Firebase Admin SDK, read
 * serviceAccountKey.json, or write Firestore. It makes 3 API requests
 * (leagues, teams, games), saves the raw JSON outside the repository, and
 * prints what the adapter would do with it.
 *
 * Usage:
 *   npm --prefix functions run build
 *   API_SPORTS_KEY=... node functions/scripts/fetchNpbGamesFromApiSports.js
 *
 * Optional env:
 *   NPB_SEASON=2026           season to read (default 2026)
 *   NPB_LEAGUE_ID=<id>        skip league detection
 *   OUT_DIR=/path/outside/repo  raw JSON folder (default: OS temp dir)
 */

'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const axios = require('axios');

const { ApiSportsBaseballClient } = require('../lib/providers/apisportsBaseball/apiClient');
const {
  apiSportsBaseballGameStatus,
  APISPORTS_BASEBALL_STATUS_NEEDS_DECISION,
} = require('../lib/providers/apisportsBaseball/statusPolicy');
const { adaptApiSportsBaseballGame } = require('../lib/adapters/apisportsBaseballAdapter');
const { npbTeams } = require('./data/npbTeams');
const { NPB_2026_SEASON_KEY } = require('./data/competitionSeasonMemberships');

const REPO_ROOT = path.resolve(__dirname, '..', '..');

function normalizeName(name) {
  return String(name).normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Proposes provider ID → canonical ID rows by exact English name only
 * (case, spaces and punctuation ignored). Anything else is left for a person.
 */
function proposeTeamTable(providerTeams, canonicalTeams = npbTeams) {
  const canonicalByName = new Map();
  for (const team of canonicalTeams) {
    for (const name of [team.nameEn, ...team.aliases]) {
      const key = normalizeName(name);
      if (key.length >= 4) canonicalByName.set(key, team.id);
    }
  }
  const table = {};
  const unmatchedProvider = [];
  const used = new Set();
  for (const team of providerTeams) {
    const key = normalizeName(team.name);
    const id = key.length >= 4 ? canonicalByName.get(key) : undefined;
    if (id && !used.has(id)) {
      table[String(team.id)] = id;
      used.add(id);
    } else {
      unmatchedProvider.push(team);
    }
  }
  const missingCanonical = canonicalTeams.map((team) => team.id).filter((id) => !used.has(id));
  return { table, unmatchedProvider, missingCanonical };
}

function pickNpbLeague(leagues) {
  return leagues.filter((league) => /\bnpb\b/i.test(league.name) && !/minor|farm|ファーム/i.test(league.name));
}

function summarizeStatuses(games) {
  const byCode = new Map();
  for (const game of games) {
    const entry = byCode.get(game.status.short) || { code: game.status.short, long: new Set(), count: 0 };
    entry.count += 1;
    if (game.status.long) entry.long.add(game.status.long);
    byCode.set(game.status.short, entry);
  }
  return [...byCode.values()]
    .map((entry) => ({
      code: entry.code,
      long: [...entry.long].join(' / '),
      count: entry.count,
      mappedTo: apiSportsBaseballGameStatus(entry.code) || null,
      needsDecision: APISPORTS_BASEBALL_STATUS_NEEDS_DECISION.includes(entry.code),
    }))
    .sort((a, b) => b.count - a.count);
}

function jstDay(game) {
  const ms = game.timestamp !== undefined ? game.timestamp * 1000 : Date.parse(game.date);
  if (!Number.isFinite(ms)) return game.date.slice(0, 10);
  return new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Same two clubs on the same JST day: must stay separate documents. */
function findDoubleheaders(games) {
  const groups = new Map();
  for (const game of games) {
    const pair = [game.homeTeam.id, game.awayTeam.id].sort((a, b) => a - b).join('-');
    const key = `${jstDay(game)}|${pair}`;
    groups.set(key, [...(groups.get(key) || []), game]);
  }
  return [...groups.entries()]
    .filter(([, list]) => list.length > 1)
    .map(([key, list]) => ({ key, gameIds: list.map((game) => game.id), dates: list.map((game) => game.date) }));
}

function adaptAll(games, table) {
  const nameJa = new Map(npbTeams.map((team) => [team.id, team.nameJa]));
  const counts = { ok: 0 };
  const samples = {};
  const docIds = new Set();
  for (const game of games) {
    const result = adaptApiSportsBaseballGame(game, {
      competitionKey: 'baseball_npb',
      competitionSeasonKey: NPB_2026_SEASON_KEY,
      leagueId: 'npb',
      teamIdForProvider: (id) => table[String(id)],
      teamNameJa: (id) => nameJa.get(id),
    });
    if (result.ok) {
      counts.ok += 1;
      if (docIds.has(result.docId)) throw new Error(`Duplicate doc ID ${result.docId}`);
      docIds.add(result.docId);
    } else {
      counts[result.reason] = (counts[result.reason] || 0) + 1;
      samples[result.reason] = samples[result.reason] || `${game.id}: ${result.detail}`;
    }
  }
  return { counts, samples };
}

function buildReport({ league, teams, parsedGames, season }) {
  const proposal = proposeTeamTable(teams);
  return {
    season,
    league,
    teamCount: teams.length,
    proposedTeamTable: proposal.table,
    unmatchedProviderTeams: proposal.unmatchedProvider,
    canonicalTeamsWithoutProviderMatch: proposal.missingCanonical,
    gameCount: parsedGames.games.length,
    parserRejected: parsedGames.rejected,
    statuses: summarizeStatuses(parsedGames.games),
    doubleheaders: findDoubleheaders(parsedGames.games),
    gamesWithoutTimestamp: parsedGames.games.filter((game) => game.timestamp === undefined).length,
    adapter: adaptAll(parsedGames.games, proposal.table),
  };
}

function resolveOutDir(value) {
  const dir = path.resolve(value || path.join(os.tmpdir(), 'npb-apisports-dryrun'));
  if (dir === REPO_ROOT || dir.startsWith(`${REPO_ROOT}${path.sep}`)) {
    throw new Error('OUT_DIR must be outside the repository (raw provider data is not committed)');
  }
  return dir;
}

function recordingHttp(outDir) {
  let n = 0;
  return {
    async get(url, config) {
      const response = await axios.get(url, config);
      n += 1;
      const name = `${String(n).padStart(2, '0')}-${new URL(url).pathname.replace(/\W+/g, '')}.json`;
      fs.writeFileSync(path.join(outDir, name), JSON.stringify({ url, params: config.params, body: response.data }, null, 2));
      return response;
    },
  };
}

async function main() {
  const apiKey = process.env.API_SPORTS_KEY;
  if (!apiKey) throw new Error('API_SPORTS_KEY is required');
  const season = Number(process.env.NPB_SEASON || 2026);
  if (!Number.isInteger(season)) throw new Error('NPB_SEASON must be a year');
  const outDir = resolveOutDir(process.env.OUT_DIR);
  fs.mkdirSync(outDir, { recursive: true });
  const client = new ApiSportsBaseballClient(apiKey, recordingHttp(outDir));

  let league;
  if (process.env.NPB_LEAGUE_ID) {
    league = { id: Number(process.env.NPB_LEAGUE_ID), name: '(from NPB_LEAGUE_ID)', seasons: [] };
  } else {
    const leagues = await client.leagues({ country: 'Japan' });
    const candidates = pickNpbLeague(leagues);
    if (candidates.length !== 1) {
      console.log(JSON.stringify({ message: 'Set NPB_LEAGUE_ID to one of these', leagues }, null, 2));
      process.exitCode = 1;
      return;
    }
    league = candidates[0];
  }

  const teams = await client.teams({ league: league.id, season });
  const parsedGames = await client.games({ league: league.id, season });
  console.log(JSON.stringify(buildReport({ league, teams, parsedGames, season }), null, 2));
  console.log(`Raw responses saved in ${outDir}. Nothing was written to Firestore.`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`${error.name}: ${error.message}`);
    if (error.kind) console.error(`kind: ${error.kind}`);
    process.exitCode = 1;
  });
}

module.exports = {
  proposeTeamTable,
  pickNpbLeague,
  summarizeStatuses,
  findDoubleheaders,
  buildReport,
  resolveOutDir,
};
