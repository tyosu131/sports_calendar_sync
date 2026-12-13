# NPB game data source review

> Created: 2026-12-13 (branch `claude/project-thread-xnn7bv`). Research only:
> no API key, no account, no Firestore write, no deploy.

## Candidates

| Source | NPB coverage | Cost / terms | Verdict |
|---|---|---|---|
| API-SPORTS API-BASEBALL | Coverage table lists NPB and NPB Minor League ([api-sports.io/sports/baseball](https://api-sports.io/sports/baseball)) | Free 100 req/day. Paid PRO 7,500 req/day at 13.00, "ALL Endpoints" and "ALL Competitions" (page shows no currency, VAT excluded). Free-plan season limits for baseball are not stated on that page; this repository recorded that the football free plan returns only 2022-2024 (`docs/current-state.md`). | **Recommended** |
| TheSportsDB | League 4591 lists the 12 clubs and 2026 results through the Japan Series (28 Oct 2026) ([thesportsdb.com/league/4591](https://www.thesportsdb.com/league/4591)) | Free key `123` is for development and testing; "Publishing an app that uses the API on an app store requires the paid plan"; commercial apps need Small Business at $20/month; full-season v2 schedule is premium only ([terms](https://www.thesportsdb.com/docs_terms_of_use.php), [API docs](https://www.thesportsdb.com/docs/api)). | Fallback |
| NPB official site (npb.jp) | Authoritative schedule and results | No public API. Site footer: 「掲載の情報、画像、映像等の二次利用および無断転載を固く禁じます。」 ([npb.jp/social/guideline.html](https://npb.jp/social/guideline.html)) | Excluded (no scraping) |
| Sportradar / Statscore / Broadage / Goalserve | Baseball coverage pages exist | Enterprise contracts, prices not public | Excluded for a personal app |

## Why API-SPORTS

1. NPB is listed by the provider itself, and one paid plan covers every
   competition, so MLB (Phase 2) and basketball (Phase 3, separate API) follow
   the same pattern.
2. The app already reserves `apisports_baseball` as the NPB/MLB
   `dataSourceKey` in `SportsRegistry`, and the football adapter shows the
   expected integration shape.
3. TheSportsDB needs a paid plan as soon as the app ships to a store, and its
   free key cannot fetch a whole season.

Not confirmed yet (needs the provider's docs or a real response, which this
environment cannot reach): free-plan access to 2026/2027 NPB, the exact game
status codes, the response shape, and the NPB league ID.

## What is blocked here

- This environment's network rejects `api-sports.io` and `www.thesportsdb.com`
  (proxy 403), and API-SPORTS documentation is rendered by JavaScript, so the
  status code list could not be read.
- An API-SPORTS key needs an account. Creating it, and any paid plan, is the
  owner's decision.

## Status mapping design (provider-neutral)

The app's stored `GameStatus` stays the existing five values
(`scheduled`, `live`, `finished`, `postponed`, `cancelled`), because the
client fails closed on unknown stored status.

| Baseball situation | Stored status | Notes |
|---|---|---|
| Not started | `scheduled` | |
| In progress, any inning, rain delay / interruption during play | `live` | Keep the provider code as `providerStatus`. |
| Final, including extra innings and called games with a result | `finished` | |
| Postponed before or during play (rain-out, 中止→後日振替) | `postponed` | The make-up game is a new provider game with its own ID and date. |
| Suspended game to be resumed later (サスペンデッド) | `postponed` | Not `live`: nothing is happening now. When resumed, the provider's game ID decides whether the same doc updates. |
| Cancelled without make-up | `cancelled` | |
| Unknown code | **reject the game** | Do not default to `scheduled`. The unused `mapBaseballStatus` in `functions/src/utils/timezone.ts` defaults unknown codes to `scheduled`; it must not be wired into a sync. |

Doubleheaders: the game document ID must be `baseball_npb_<providerGameId>`,
never date + home + away, so two games on one day stay separate. Start time
comes from the provider timestamp; a doubleheader's second game may have no
fixed start time, which the calendar should show as TBD rather than inventing
one.

## Team ID mapping plan

Map provider team IDs to the 12 stable IDs in `npbTeams.js` with an explicit
table (like `providers/goal/teamIdentity.ts`), never by fuzzy matching at
sync time. TheSportsDB's names on the league page already line up one to one:
"Orix Buffaloes" → `orix_buffaloes`, "Yokohama DeNA BayStars" →
`yokohama_dena_baystars`, and the other ten match the NPB English names.

## Decision and code prepared without a key (2026-12-14)

The owner chose API-SPORTS. Built and tested with synthetic payloads only:

| File | What it does |
|---|---|
| `functions/src/providers/apisportsBaseball/apiClient.ts` | Client for `v1.baseball.api-sports.io` (`/leagues`, `/teams`, `/games`). Runtime-validates each item; maps envelope `errors` to `auth` / `plan_restricted` / `rate_limited` / `provider_error` instead of returning an empty list. |
| `functions/src/providers/apisportsBaseball/statusPolicy.ts` | Candidate status table (`NS`, `IN1`-`IN9`, `IN`, `INTR`, `FT`, `POST`, `SUSP`, `CANC`). `APISPORTS_BASEBALL_STATUS_TABLE_VERIFIED = false` until a real response confirms the codes. `ABD` is left out on purpose (no-game vs called game needs the owner's decision). |
| `functions/src/providers/apisportsBaseball/teamIdentity.ts` | Explicit provider ID → 12 canonical IDs table, empty until confirmed; validator rejects duplicates and unknown clubs. |
| `functions/src/adapters/apisportsBaseballAdapter.ts` | Game → `GameDoc`. Doc ID `baseball_npb_<providerGameId>`. Rejects unknown status, unmapped clubs, and a start time without an offset or where `date` and `timestamp` disagree. |
| `functions/scripts/fetchNpbGamesFromApiSports.js` | Dry run (3 requests, no Firebase). Saves raw JSON outside the repo and prints: league, proposed team table (exact English name only), status codes seen with their long text, doubleheaders, adapter accept/reject counts. |

Run on a machine that can reach the API (no Firestore access needed):

```
npm --prefix functions ci
npm --prefix functions run build
API_SPORTS_KEY=<key> node functions/scripts/fetchNpbGamesFromApiSports.js > npb-dryrun-report.json
```

If it prints `kind: plan_restricted`, the free plan does not cover the season.
From the report, the next commit fills the team table, confirms or edits the
status table and flips the verified flag. A sync pipeline comes after that.

## Next steps (need the owner's yes)

1. Create an API-SPORTS account and key (free first), and allow this
   environment to reach `v1.baseball.api-sports.io` (or run the dry-run on the
   owner's machine).
2. With the key: read `/leagues?country=Japan`, `/teams?league=<NPB>&season=2026`
   and `/games?league=<NPB>&season=2026`, save the raw JSON outside the repo,
   then build the ID table, status table and adapter from what the response
   and docs actually show. No Firestore write.
3. If the free plan rejects the 2026/2027 season, decide whether PRO is worth it.
