/**
 * jleagueShortNames.js
 *
 * Reviewed compact display names for J.League clubs (presentation only).
 *
 * Source: J.League official standings pages, which print each club's full
 * name followed by the league's own short name:
 *   https://www.jleague.jp/j1/standings/
 *   https://www.jleague.jp/j2/standings/
 *   https://www.jleague.jp/j3/standings/
 * Checked 2026-12-11. Width (Ｆ / F, Ｃ / C) is kept exactly as printed there.
 *
 * Rules:
 *   - Keyed by canonical team id from j1Teams.js / j2Teams.js / j3Teams.js.
 *   - Display only. Never used for identity, search keywords, Firestore writes
 *     or calendar output.
 *   - Do not invent an abbreviation. A club without an official short name
 *     keeps its full display name.
 *
 * This file is data-only: no Firebase Admin SDK, no network, no Firestore.
 */

'use strict';

const JLEAGUE_SHORT_NAME_SOURCE = 'https://www.jleague.jp/{j1,j2,j3}/standings/ (checked 2026-12-11)';

const jleagueShortNamesById = Object.freeze({
  // J1
  fc_tokyo: 'FC東京',
  kashiwa_reysol: '柏',
  fc_machida_zelvia: '町田',
  vissel_kobe: '神戸',
  sanfrecce_hiroshima: '広島',
  yokohama_f_marinos: '横浜FM',
  kawasaki_frontale: '川崎Ｆ',
  kashima_antlers: '鹿島',
  fagiano_okayama: '岡山',
  urawa_reds: '浦和',
  kyoto_sanga: '京都',
  nagoya_grampus: '名古屋',
  jef_united_chiba: '千葉',
  mito_hollyhock: '水戸',
  shimizu_s_pulse: '清水',
  cerezo_osaka: 'Ｃ大阪',
  tokyo_verdy: '東京Ｖ',
  gamba_osaka: 'Ｇ大阪',
  v_varen_nagasaki: '長崎',
  avispa_fukuoka: '福岡',
  // J2
  albirex_niigata: '新潟',
  vegalta_sendai: '仙台',
  kataller_toyama: '富山',
  yokohama_fc: '横浜FC',
  rb_omiya_ardija: '大宮',
  tegevajaro_miyazaki: '宮崎',
  jubilo_iwata: '磐田',
  sagan_tosu: '鳥栖',
  hokkaido_consadole_sapporo: '札幌',
  shonan_bellmare: '湘南',
  iwaki_fc: 'いわき',
  tokushima_vortis: '徳島',
  blaublitz_akita: '秋田',
  oita_trinita: '大分',
  montedio_yamagata: '山形',
  fujieda_myfc: '藤枝',
  vanraure_hachinohe: '八戸',
  fc_imabari: '今治',
  tochigi_city: '栃木Ｃ',
  ventforet_kofu: '甲府',
  // J3
  sc_sagamihara: '相模原',
  fc_osaka: 'FC大阪',
  renofa_yamaguchi: '山口',
  kagoshima_united: '鹿児島',
  fc_gifu: '岐阜',
  nara_club: '奈良',
  zweigen_kanazawa: '金沢',
  ac_nagano_parceiro: '長野',
  fc_ryukyu: '琉球',
  tochigi_sc: '栃木SC',
  ehime_fc: '愛媛',
  roasso_kumamoto: '熊本',
  fukushima_united: '福島',
  giravanz_kitakyushu: '北九州',
  matsumoto_yamaga: '松本',
  reilac_shiga: '滋賀',
  gainare_tottori: '鳥取',
  kamatamare_sanuki: '讃岐',
  thespa_gunma: '群馬',
  kochi_united: '高知',
});

module.exports = {JLEAGUE_SHORT_NAME_SOURCE, jleagueShortNamesById};
