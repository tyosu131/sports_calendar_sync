# NPB team master and 2026 membership review

> Created: 2026-12-11 (branch `claude/project-thread-xnn7bv`, repository only)

Phase 2 (Baseball Foundation) first step from
[competition-expansion-roadmap.md](competition-expansion-roadmap.md):
stable NPB club identity plus one season membership. No sync provider, no
Firestore write, no deploy.

## Sources

- NPB official team index: https://npb.jp/teams/ and https://npb.jp/eng/teams/
  (12 clubs, Central and Pacific, read 2026-12-11).
- NPB 2026 final standings: https://npb.jp/bis/eng/2026/stats/std_c.html and
  https://npb.jp/bis/eng/2026/stats/std_p.html (both labeled Final, 143 games
  per club).

## Team master (`functions/scripts/data/npbTeams.js`)

| League | teamId | 日本語名 | English (as NPB writes it) |
|---|---|---|---|
| Central | `hanshin_tigers` | 阪神タイガース | Hanshin Tigers |
| Central | `yokohama_dena_baystars` | 横浜DeNAベイスターズ | YOKOHAMA DeNA BAYSTARS |
| Central | `yomiuri_giants` | 読売ジャイアンツ | Yomiuri Giants |
| Central | `chunichi_dragons` | 中日ドラゴンズ | Chunichi Dragons |
| Central | `hiroshima_toyo_carp` | 広島東洋カープ | Hiroshima Toyo Carp |
| Central | `tokyo_yakult_swallows` | 東京ヤクルトスワローズ | Tokyo Yakult Swallows |
| Pacific | `fukuoka_softbank_hawks` | 福岡ソフトバンクホークス | Fukuoka SoftBank Hawks |
| Pacific | `hokkaido_nippon_ham_fighters` | 北海道日本ハムファイターズ | Hokkaido Nippon-Ham Fighters |
| Pacific | `orix_buffaloes` | オリックス・バファローズ | ORIX Buffaloes |
| Pacific | `tohoku_rakuten_golden_eagles` | 東北楽天ゴールデンイーグルス | Tohoku Rakuten Golden Eagles |
| Pacific | `saitama_seibu_lions` | 埼玉西武ライオンズ | Saitama Seibu Lions |
| Pacific | `chiba_lotte_marines` | 千葉ロッテマリーンズ | Chiba Lotte Marines |

- `yomiuri_giants` and `hanshin_tigers` keep the IDs the sample repository
  already used.
- Aliases are the usual short names (巨人, 阪神, DeNA, 楽天 …) and the
  nickname, so Search finds them.
- No `externalTeamId` and no `logoUrl`: no baseball provider is chosen, and
  logos stay neutral until rights are confirmed.
- `dataSourceKey` is `npb_official_index`, which says the rows come from the
  official index and not from a sync API.
- Registered as `baseball_npb` in `competitionRegistry.js`, so the generic
  `seedCompetitionTeams.js` / `verifyCompetitionTeams.js` pipeline covers it.

## Membership (`baseball_npb_2026`)

- `groups`: `central` (セントラル・リーグ) and `pacific` (パシフィック・リーグ),
  six clubs each.
- `status: review`, `seedable: false` (All-Sports Season Rollover Policy).
- Seed and verify scripts now collect confirmed team IDs from every
  registered competition, not only J1/J2/J3.

## App

- Sample team repository lists all 12 clubs under NPB.
- In production, the NPB list uses the legacy team-master fallback until the
  membership is seeded, so it shows whatever `/teams` holds with
  `competitionKey == baseball_npb`.
- When the readable membership has two or more `groups`, the league screen
  shows one heading per group (セントラル・リーグ / パシフィック・リーグ) with its
  clubs under it. Flat memberships and the legacy fallback keep the plain grid,
  so NPB shows headings only after `baseball_npb_2026` is approved and seeded.

## Checks

- `node functions/scripts/seedCompetitionTeams.js baseball_npb --dry-run`: 12 docs, no write.
- `node functions/scripts/verifyCompetitionTeams.js baseball_npb --dry-run`: PASS.
- `node functions/scripts/verifyCompetitionSeasonMemberships.js`: PASS.
- `node functions/scripts/seedCompetitionSeasonMemberships.js --dry-run`: PASS, NPB not a write candidate.

## Human Gates (not done)

1. Check whether production `/teams` already has NPB documents (for example
   from earlier sample seeding) before writing, so IDs are not duplicated.
2. Seed the team master: `node functions/scripts/seedCompetitionTeams.js baseball_npb`.
3. Approve `baseball_npb_2026` (flip to `seedable`), then seed it with
   `--write --season baseball_npb_2026`.

## Not decided yet

- Game data source: see [npb-game-data-source-review.md](npb-game-data-source-review.md) (API-SPORTS recommended, not connected).

- Baseball data provider. `functions/src/utils/timezone.ts` has an unused
  `mapBaseballStatus` whose status codes are not checked against any provider
  document; it should be replaced by a provider-specific mapping once a
  provider is chosen (suspended games, doubleheaders, innings).
- 2027 season membership: add `baseball_npb_2027` as `review` once NPB
  publishes the 2027 schedule.
- NPB farm leagues (`baseball_npb_farm`), MLB.
