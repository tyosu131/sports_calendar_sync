/**
 * npbTeams.js
 *
 * Stable team identity for Nippon Professional Baseball (NPB) first-team
 * clubs.
 *
 * This file is data-only: it must not initialize Firebase Admin SDK, read
 * serviceAccountKey.json, call external APIs, or write Firestore.
 *
 * Source: NPB official team index (https://npb.jp/teams/ and
 * https://npb.jp/eng/teams/), checked 2026-12-11. Review:
 * docs/npb-team-master-review.md.
 *
 * No sync provider is chosen for baseball yet, so these rows carry no
 * externalTeamId and no logoUrl. Add them only after a provider and its IDs
 * are confirmed. Central / Pacific league membership belongs in
 * competitionSeasonMemberships, not here.
 */

'use strict';

const NPB_COMPETITION_KEY = 'baseball_npb';
const NPB_LEAGUE_ID = 'npb';
const NPB_COUNTRY = 'Japan';
// No baseball data provider is chosen. This marks the rows as coming from
// the official team index rather than from a sync API.
const NPB_DATA_SOURCE_KEY = 'npb_official_index';
const NPB_SPORT_TYPE = 'baseball';

const NPB_SOURCE = 'NPB official team index https://npb.jp/teams/ + https://npb.jp/eng/teams/ (checked 2026-12-11)';

function npbTeam(id, nameJa, nameEn, aliases) {
  return {
    id,
    nameJa,
    nameEn,
    aliases: [...aliases, nameEn],
    source: NPB_SOURCE,
    status: 'confirmed',
  };
}

/** Central League clubs, in the order the official index lists them. */
const NPB_CENTRAL_TEAM_IDS = [
  'hanshin_tigers',
  'yokohama_dena_baystars',
  'yomiuri_giants',
  'chunichi_dragons',
  'hiroshima_toyo_carp',
  'tokyo_yakult_swallows',
];

/** Pacific League clubs, in the order the official index lists them. */
const NPB_PACIFIC_TEAM_IDS = [
  'fukuoka_softbank_hawks',
  'hokkaido_nippon_ham_fighters',
  'orix_buffaloes',
  'tohoku_rakuten_golden_eagles',
  'saitama_seibu_lions',
  'chiba_lotte_marines',
];

const npbTeams = [
  npbTeam('hanshin_tigers', '阪神タイガース', 'Hanshin Tigers', ['阪神', 'タイガース']),
  npbTeam('yokohama_dena_baystars', '横浜DeNAベイスターズ', 'YOKOHAMA DeNA BAYSTARS', ['DeNA', 'ベイスターズ', '横浜']),
  npbTeam('yomiuri_giants', '読売ジャイアンツ', 'Yomiuri Giants', ['巨人', 'ジャイアンツ', '読売']),
  npbTeam('chunichi_dragons', '中日ドラゴンズ', 'Chunichi Dragons', ['中日', 'ドラゴンズ']),
  npbTeam('hiroshima_toyo_carp', '広島東洋カープ', 'Hiroshima Toyo Carp', ['広島', 'カープ']),
  npbTeam('tokyo_yakult_swallows', '東京ヤクルトスワローズ', 'Tokyo Yakult Swallows', ['ヤクルト', 'スワローズ']),
  npbTeam('fukuoka_softbank_hawks', '福岡ソフトバンクホークス', 'Fukuoka SoftBank Hawks', ['ソフトバンク', 'ホークス']),
  npbTeam('hokkaido_nippon_ham_fighters', '北海道日本ハムファイターズ', 'Hokkaido Nippon-Ham Fighters', ['日本ハム', 'ファイターズ']),
  npbTeam('orix_buffaloes', 'オリックス・バファローズ', 'ORIX Buffaloes', ['オリックス', 'バファローズ']),
  npbTeam('tohoku_rakuten_golden_eagles', '東北楽天ゴールデンイーグルス', 'Tohoku Rakuten Golden Eagles', ['楽天', 'イーグルス']),
  npbTeam('saitama_seibu_lions', '埼玉西武ライオンズ', 'Saitama Seibu Lions', ['西武', 'ライオンズ']),
  npbTeam('chiba_lotte_marines', '千葉ロッテマリーンズ', 'Chiba Lotte Marines', ['ロッテ', 'マリーンズ']),
];

const npbTeamsTodo = [];

module.exports = {
  NPB_COMPETITION_KEY,
  NPB_LEAGUE_ID,
  NPB_COUNTRY,
  NPB_DATA_SOURCE_KEY,
  NPB_SPORT_TYPE,
  NPB_CENTRAL_TEAM_IDS,
  NPB_PACIFIC_TEAM_IDS,
  npbTeams,
  npbTeamsTodo,
};
