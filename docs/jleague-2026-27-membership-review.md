# J.LEAGUE 2026/27 Division Membership Review

> Created: 2026-12-11
> Scope: canonical season membership for `football_j1`, `football_j2`, and
> `football_j3`, plus J2 / J3 as browsable registry competitions.
> No Firestore write, deploy, or provider sync was performed.

## Sources

- J.LEAGUE official, 2026/27 player directory (published 2026-07-16):
  <https://www.jleague.jp/news/article/34439/>. The page lists the clubs
  under `■Ｊ１`, `■Ｊ２`, `■Ｊ３` (20 each).
- J.LEAGUE official, 2026/27 season period (published 2025-10-28):
  <https://www.jleague.jp/news/article/32304/>. Matchday 1 is
  2026-08-08/09. J1 ends 2027-06-05/06; J2 and J3 end 2027-05-22/23.

The 2026 `百年構想リーグ` specials (Feb to Jun 2026) had no promotion or
relegation. The 2026/27 divisions are a separate season and are modeled as
separate memberships.

## Data

`functions/scripts/data/competitionSeasonMemberships.js`

| competitionSeasonKey | competitionKey | membershipType | clubs |
|---|---|---|---|
| `football_j1_2026_27` | `football_j1` | `league` | 20 |
| `football_j2_2026_27` | `football_j2` | `league` | 20 |
| `football_j3_2026_27` | `football_j3` | `league` | 20 |

- `seasonYear` is `2026` (the season's start year).
- Shape is `memberTeamIds` (no groups).
- Every ID is a `confirmed` row in `j1Teams.js` / `j2Teams.js` /
  `j3Teams.js`. All 60 confirmed J.LEAGUE team-master rows appear exactly once.
- `status: review`, `seedable: false`, per the All-Sports Season Rollover
  Policy in `docs/current-state.md`: a new season becomes seedable only after
  human approval.

### Abbreviation mapping (official directory label → stable team ID)

J1: 鹿島 `kashima_antlers`, 水戸 `mito_hollyhock`, 浦和 `urawa_reds`,
千葉 `jef_united_chiba`, 柏 `kashiwa_reysol`, FC東京 `fc_tokyo`,
東京Ｖ `tokyo_verdy`, 町田 `fc_machida_zelvia`, 川崎Ｆ `kawasaki_frontale`,
横浜FM `yokohama_f_marinos`, 清水 `shimizu_s_pulse`, 名古屋 `nagoya_grampus`,
京都 `kyoto_sanga`, Ｇ大阪 `gamba_osaka`, Ｃ大阪 `cerezo_osaka`,
神戸 `vissel_kobe`, 岡山 `fagiano_okayama`, 広島 `sanfrecce_hiroshima`,
福岡 `avispa_fukuoka`, 長崎 `v_varen_nagasaki`.

J2: 札幌 `hokkaido_consadole_sapporo`, 八戸 `vanraure_hachinohe`,
仙台 `vegalta_sendai`, 秋田 `blaublitz_akita`, 山形 `montedio_yamagata`,
いわき `iwaki_fc`, 栃木Ｃ `tochigi_city`, 大宮 `rb_omiya_ardija`,
横浜FC `yokohama_fc`, 湘南 `shonan_bellmare`, 甲府 `ventforet_kofu`,
新潟 `albirex_niigata`, 富山 `kataller_toyama`, 磐田 `jubilo_iwata`,
藤枝 `fujieda_myfc`, 徳島 `tokushima_vortis`, 今治 `fc_imabari`,
鳥栖 `sagan_tosu`, 大分 `oita_trinita`, 宮崎 `tegevajaro_miyazaki`.

J3: 福島 `fukushima_united`, 栃木SC `tochigi_sc`, 群馬 `thespa_gunma`,
相模原 `sc_sagamihara`, 松本 `matsumoto_yamaga`, 長野 `ac_nagano_parceiro`,
金沢 `zweigen_kanazawa`, 岐阜 `fc_gifu`, 滋賀 `reilac_shiga`,
FC大阪 `fc_osaka`, 奈良 `nara_club`, 鳥取 `gainare_tottori`,
山口 `renofa_yamaguchi`, 讃岐 `kamatamare_sanuki`, 愛媛 `ehime_fc`,
高知 `kochi_united`, 北九州 `giravanz_kitakyushu`, 熊本 `roasso_kumamoto`,
鹿児島 `kagoshima_united`, 琉球 `fc_ryukyu`.

### Clubs whose team-master `competitionKey` differs from 2026/27

Team master is stable identity and is not rewritten. Division lives in
membership.

| 2026/27 | teamId | team master `competitionKey` |
|---|---|---|
| J2 | `vanraure_hachinohe` | `football_j3` |
| J2 | `kataller_toyama` | `football_j3` |
| J2 | `fc_imabari` | `football_j3` |
| J2 | `tegevajaro_miyazaki` | `football_j3` |
| J3 | `tochigi_sc` | `football_j2` |
| J3 | `thespa_gunma` | `football_j2` |
| J3 | `renofa_yamaguchi` | `football_j2` |
| J3 | `ehime_fc` | `football_j2` |
| J3 | `roasso_kumamoto` | `football_j2` |
| J3 | `kagoshima_united` | `football_j2` |

## App

- `SportsRegistry` adds `football_j2` (J2リーグ) and `football_j3`
  (J3リーグ). J1's registry label changes from `Jリーグ` to `J1リーグ` so the
  three rows are distinguishable. `CompetitionDisplayPolicy` (Dart and
  Functions) adds J2 / J3 names and compact labels `J2` / `J3`.
- League team lists for J1 / J2 / J3 read canonical membership once seeded.
  Until then they use the explicit legacy fallback (team-master
  `competitionKey`), which shows the 10 clubs above under their older
  division.
- Search sport-home also queries `football_j2` / `football_j3`. That path is
  still the legacy team-master query, so J2 / J3 clubs join サッカー search
  results regardless of membership.
- No J2 / J3 game sync exists. League cards for those clubs show no next match.

## Verification

- `node functions/scripts/verifyCompetitionSeasonMemberships.js`: PASS. It
  also checks that the three 2026/27 divisions have 20 clubs each and share
  none.
- `node functions/scripts/seedCompetitionSeasonMemberships.js --dry-run`:
  PASS, 4 write candidates (the 2026 J2/J3 special plus the three divisions).
  The seed script now accepts the `memberTeamIds` shape and writes exactly one
  of `groups` / `memberTeamIds`.

## Human Gates (not done)

1. Confirm production `/teams/{id}` contains all 60 IDs
   (`npm --prefix functions run verify:teams` per competition, or a read-only
   check).
2. After approval, change the three entries to `status: seedable`,
   `seedable: true` in a reviewed commit, then seed them one at a time:
   `node functions/scripts/seedCompetitionSeasonMemberships.js --write --season football_j1_2026_27`
   (then `football_j2_2026_27`, `football_j3_2026_27`).
3. Confirm production rules allow client read of `competitionSeasonMemberships`
   (`af1109b`), which is still an open V1.5 handoff item.

## Known limits

- `FirestoreCompetitionMembershipRepository` picks the highest `seasonYear`,
  then the larger `competitionSeasonKey`. A future `football_j1_2026_hyakunen`
  (also `seasonYear: 2026`) would sort after `football_j1_2026_27`. Add a
  season date or an explicit current flag before adding such a membership.
- `competitionSeasons.js` still holds only the 2026 J1 百年構想 profile.
  A 2026/27 sync profile needs an API season and plan check first.
