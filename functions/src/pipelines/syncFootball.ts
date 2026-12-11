/**
 * syncFootball.ts
 *
 * Pipeline: API-SPORTS (API-Football v3) → timezone normalization → translation → Firestore
 *
 * Triggered by: Cloud Scheduler (e.g. every 6 hours)
 * Entry point: exported `syncFootballFixtures` function
 *
 * Flow:
 *   1. Read all football leagues from Firestore (those with rapidApiId set)
 *   2. For each league, fetch fixtures from API-SPORTS for the next 30 days
 *   3. Normalize timezone: store UTC Timestamp + JST string
 *   4. Apply translation map: English team/league names → Japanese
 *   5. Upsert into /games/{fixtureId} in Firestore
 */

import axios from "axios";
import { getFirestore } from "firebase-admin/firestore";
import { adaptFootballFixtureToGameDoc } from "../adapters/football_adapter";
import {
  findCompetitionSeasonProfileForLeague,
  japanCalendarDate,
} from "../config/competitionSeasons";
import { RapidApiFootballFixture } from "../types";
import { getTranslationMap, translateTeamName } from "../utils/translation";

const RAPID_API_HOST = "v3.football.api-sports.io";
const RAPID_API_BASE = `https://${RAPID_API_HOST}`;

interface SyncedTeamRef {
  docId: string;
  nameJa: string;
}

/**
 * Fetch football fixtures for a league from API-SPORTS (direct contract).
 * Base URL: https://v3.football.api-sports.io/
 * Auth header: x-apisports-key
 */
async function fetchFixtures(
  leagueId: number,
  season: number,
  rapidApiKey: string
): Promise<RapidApiFootballFixture[]> {
  const today = new Date().toISOString().split("T")[0];
  const future = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split("T")[0];

  const response = await axios.get(`${RAPID_API_BASE}/fixtures`, {
    headers: {
      "x-apisports-key": rapidApiKey,
    },
    params: {
      league: leagueId,
      season,
      from: today,
      to: future,
      timezone: "UTC",
    },
  });

  return response.data.response as RapidApiFootballFixture[];
}

/**
 * Main sync pipeline for football.
 * Call this from a scheduled Cloud Function.
 */
export async function syncFootballFixtures(
  rapidApiKey: string,
  now: Date = new Date()
): Promise<void> {
  const db = getFirestore();

  // 1. Load all football leagues with a rapidApiId
  const leaguesSnap = await db
    .collection("leagues")
    .where("sportType", "==", "football")
    .get();

  if (leaguesSnap.empty) {
    console.log("No football leagues found in Firestore.");
    return;
  }

  // 2. Load translation map for football
  const translationMap = await getTranslationMap("football");

  // 3. Load all football teams (for ID mapping: externalTeamId → docId)
  const teamsSnap = await db
    .collection("teams")
    .where("sportType", "==", "football")
    .get();

  const teamByExternalId = new Map<number, SyncedTeamRef>();
  teamsSnap.forEach((doc) => {
    const data = doc.data();
    const externalTeamId =
      typeof data.externalTeamId === "number" ?
        data.externalTeamId :
        data.rapidApiId as number | undefined;

    if (typeof externalTeamId === "number") {
      teamByExternalId.set(externalTeamId, {
        docId: doc.id,
        nameJa: data.nameJa,
      });
    }
  });

  // 4. For each league, fetch and upsert fixtures
  const batch = db.batch();
  let batchCount = 0;
  const MAX_BATCH = 400; // Firestore batch limit is 500

  for (const leagueDoc of leaguesSnap.docs) {
    const leagueData = leagueDoc.data();
    const externalLeagueId =
      leagueData.externalLeagueId as number | undefined ??
      leagueData.rapidApiId as number | undefined;
    const competitionKey =
      leagueData.competitionKey as string | undefined ??
      leagueData.sportKey as string | undefined;
    const seasonProfile = findCompetitionSeasonProfileForLeague({
      competitionKey,
      externalLeagueId,
    }, now);

    if (!seasonProfile) {
      console.warn(
        `Skipping ${leagueData.nameEn}: no single competition season profile covers ${japanCalendarDate(now)}.`
      );
      continue;
    }

    if (!seasonProfile.apiAccessibleOnCurrentPlan) {
      console.warn(
        `Skipping ${leagueData.nameEn}: competitionSeasonKey=${seasonProfile.competitionSeasonKey} apiSeason=${seasonProfile.apiSeason} is marked inaccessible on the current API plan.`
      );
      continue;
    }

    console.log(
      `Fetching fixtures for league: ${leagueData.nameEn}, competitionSeasonKey=${seasonProfile.competitionSeasonKey}, apiSeason=${seasonProfile.apiSeason}`
    );

    let fixtures: RapidApiFootballFixture[];
    try {
      fixtures = await fetchFixtures(
        seasonProfile.externalLeagueId,
        seasonProfile.apiSeason,
        rapidApiKey
      );
    } catch (err) {
      console.error(`Failed to fetch fixtures for ${leagueData.nameEn}:`, err);
      continue;
    }

    for (const fixture of fixtures) {
      const homeRapidId = fixture.teams.home.id;
      const awayRapidId = fixture.teams.away.id;

      const homeTeam = teamByExternalId.get(homeRapidId);
      const awayTeam = teamByExternalId.get(awayRapidId);

      if (!homeTeam || !awayTeam) {
        const missingTeams = [
          !homeTeam ?
            `home id=${homeRapidId} name="${fixture.teams.home.name}"` :
            undefined,
          !awayTeam ?
            `away id=${awayRapidId} name="${fixture.teams.away.name}"` :
            undefined,
        ].filter((value): value is string => value !== undefined);

        console.warn(
          `Skipping fixture ${fixture.fixture.id}: unmapped API-SPORTS team(s): ${missingTeams.join(", ")}.`
        );
        continue;
      }

      // Apply translation (fall back to English name)
      const homeTeamNameJa =
        homeTeam.nameJa ??
        translateTeamName(translationMap, fixture.teams.home.name);
      const awayTeamNameJa =
        awayTeam.nameJa ??
        translateTeamName(translationMap, fixture.teams.away.name);

      const gameDoc = adaptFootballFixtureToGameDoc(
        fixture,
        seasonProfile.competitionKey,
        seasonProfile.competitionSeasonKey,
        leagueDoc.id,
        homeTeam.docId,
        awayTeam.docId,
        homeTeamNameJa,
        awayTeamNameJa
      );

      const gameRef = db
        .collection("games")
        .doc(`football_${fixture.fixture.id}`);
      batch.set(gameRef, gameDoc, { merge: true });
      batchCount++;

      // Commit in chunks to avoid hitting the 500-write limit
      if (batchCount >= MAX_BATCH) {
        await batch.commit();
        batchCount = 0;
      }
    }
  }

  if (batchCount > 0) {
    await batch.commit();
  }

  console.log("Football sync complete.");
}
