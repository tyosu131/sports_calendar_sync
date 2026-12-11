/**
 * competitionSeasonMemberships.js
 *
 * Data-only source of truth for season / tournament membership review.
 *
 * This intentionally does not write Firestore. It models membership separately
 * from stable team identity so promotion / relegation can move the same
 * internal team ID between J1 / J2 / J3 season memberships without duplicating
 * club documents.
 */

'use strict';

/**
 * Minimal CompetitionSeasonMembership contract.
 *
 * A membership owns the competition/season relationship; a team document does
 * not. `memberTeamIds` is used for ungrouped competitions, while `groups` keeps
 * the existing special-tournament shape. A membership must use one shape, and
 * a stable team ID may intentionally occur in any number of different season
 * memberships.
 *
 * @typedef {Object} CompetitionSeasonMembership
 * @property {string} competitionSeasonKey
 * @property {string} competitionKey
 * @property {number} seasonYear
 * @property {string} displayNameJa
 * @property {'league'|'special_tournament'|'cup'|'playoff'} membershipType
 * @property {string[]} [memberTeamIds]
 * @property {{groupKey: string, displayNameJa: string, teamIds: string[]}[]} [groups]
 * @property {Object<string, string>} [teamIdStatuses]
 * @property {'review'|'approved'|'seedable'|'seeded'} status
 * @property {boolean} seedable
 */

const {
  NPB_CENTRAL_TEAM_IDS,
  NPB_PACIFIC_TEAM_IDS,
} = require('./npbTeams');

const jLeagueMembershipScaffolds = [
  {
    competitionSeasonKey: 'football_j2_membership_tbd',
    competitionKey: 'football_j2',
    season: 'TBD',
    memberTeamIds: [],
    status: 'scaffold',
    source: 'Membership source not verified yet.',
    notes:
      'Add only stable /teams/{id} values after official season membership review. Do not duplicate clubs already present in team master data.',
  },
  {
    competitionSeasonKey: 'football_j3_membership_tbd',
    competitionKey: 'football_j3',
    season: 'TBD',
    memberTeamIds: [],
    status: 'scaffold',
    source: 'Membership source not verified yet.',
    notes:
      'Add only stable /teams/{id} values after official season membership review. Do not duplicate clubs already present in team master data.',
  },
];

const FOOTBALL_J2_J3_2026_HYAKUNEN_TEAM_ID_STATUSES = {
  vegalta_sendai: 'confirmed_team_master',
  shonan_bellmare: 'confirmed_team_master',
  blaublitz_akita: 'confirmed_team_master',
  sc_sagamihara: 'confirmed_team_master',
  yokohama_fc: 'confirmed_team_master',
  montedio_yamagata: 'confirmed_team_master',
  thespa_gunma: 'confirmed_team_master',
  tochigi_city: 'confirmed_team_master',
  tochigi_sc: 'confirmed_team_master',
  vanraure_hachinohe: 'confirmed_team_master',
  ventforet_kofu: 'confirmed_team_master',
  iwaki_fc: 'confirmed_team_master',
  rb_omiya_ardija: 'confirmed_team_master',
  hokkaido_consadole_sapporo: 'confirmed_team_master',
  fujieda_myfc: 'confirmed_team_master',
  fc_gifu: 'confirmed_team_master',
  matsumoto_yamaga: 'confirmed_team_master',
  jubilo_iwata: 'confirmed_team_master',
  fukushima_united: 'confirmed_team_master',
  ac_nagano_parceiro: 'confirmed_team_master',
  kataller_toyama: 'confirmed_team_master',
  tokushima_vortis: 'confirmed_team_master',
  albirex_niigata: 'confirmed_team_master',
  kochi_united: 'confirmed_team_master',
  ehime_fc: 'confirmed_team_master',
  zweigen_kanazawa: 'confirmed_team_master',
  fc_osaka: 'confirmed_team_master',
  fc_imabari: 'confirmed_team_master',
  nara_club: 'confirmed_team_master',
  kamatamare_sanuki: 'confirmed_team_master',
  tegevajaro_miyazaki: 'confirmed_team_master',
  sagan_tosu: 'confirmed_team_master',
  kagoshima_united: 'confirmed_team_master',
  renofa_yamaguchi: 'confirmed_team_master',
  roasso_kumamoto: 'confirmed_team_master',
  oita_trinita: 'confirmed_team_master',
  gainare_tottori: 'confirmed_team_master',
  giravanz_kitakyushu: 'confirmed_team_master',
  reilac_shiga: 'confirmed_team_master',
  fc_ryukyu: 'confirmed_team_master',
};

// 2026/27 J.LEAGUE divisions (autumn-spring season, 2026-08 to 2027-06).
// Source: J.LEAGUE official 2026/27 player directory, which lists the clubs
// under ■Ｊ１ / ■Ｊ２ / ■Ｊ３. Clubs are stable /teams/{id} values; the
// team master `competitionKey` is the club's earlier division and is not
// rewritten here. Promotion/relegation is expressed only by these lists.
const JLEAGUE_2026_27_SOURCE = {
  official: [
    'https://www.jleague.jp/news/article/34439/',
    'https://www.jleague.jp/news/article/32304/',
  ],
  reviewDocument: 'docs/jleague-2026-27-membership-review.md',
};

const JLEAGUE_2026_27_J1_TEAM_IDS = [
  'kashima_antlers',
  'mito_hollyhock',
  'urawa_reds',
  'jef_united_chiba',
  'kashiwa_reysol',
  'fc_tokyo',
  'tokyo_verdy',
  'fc_machida_zelvia',
  'kawasaki_frontale',
  'yokohama_f_marinos',
  'shimizu_s_pulse',
  'nagoya_grampus',
  'kyoto_sanga',
  'gamba_osaka',
  'cerezo_osaka',
  'vissel_kobe',
  'fagiano_okayama',
  'sanfrecce_hiroshima',
  'avispa_fukuoka',
  'v_varen_nagasaki',
];

const JLEAGUE_2026_27_J2_TEAM_IDS = [
  'hokkaido_consadole_sapporo',
  'vanraure_hachinohe',
  'vegalta_sendai',
  'blaublitz_akita',
  'montedio_yamagata',
  'iwaki_fc',
  'tochigi_city',
  'rb_omiya_ardija',
  'yokohama_fc',
  'shonan_bellmare',
  'ventforet_kofu',
  'albirex_niigata',
  'kataller_toyama',
  'jubilo_iwata',
  'fujieda_myfc',
  'tokushima_vortis',
  'fc_imabari',
  'sagan_tosu',
  'oita_trinita',
  'tegevajaro_miyazaki',
];

const JLEAGUE_2026_27_J3_TEAM_IDS = [
  'fukushima_united',
  'tochigi_sc',
  'thespa_gunma',
  'sc_sagamihara',
  'matsumoto_yamaga',
  'ac_nagano_parceiro',
  'zweigen_kanazawa',
  'fc_gifu',
  'reilac_shiga',
  'fc_osaka',
  'nara_club',
  'gainare_tottori',
  'renofa_yamaguchi',
  'kamatamare_sanuki',
  'ehime_fc',
  'kochi_united',
  'giravanz_kitakyushu',
  'roasso_kumamoto',
  'kagoshima_united',
  'fc_ryukyu',
];

function confirmedStatuses(teamIds) {
  return Object.fromEntries(
    teamIds.map((teamId) => [teamId, 'confirmed_team_master']),
  );
}

function jleague202627Division(competitionKey, displayNameJa, teamIds) {
  return {
    competitionSeasonKey: `${competitionKey}_2026_27`,
    seasonYear: 2026,
    competitionKey,
    displayNameJa,
    membershipType: 'league',
    source: JLEAGUE_2026_27_SOURCE,
    memberTeamIds: teamIds,
    teamIdStatuses: confirmedStatuses(teamIds),
    // All-Sports Season Rollover Policy: new seasons start as review and
    // become seedable only after human approval.
    status: 'review',
    seedable: false,
  };
}

/** competitionSeasonKeys of the three 2026/27 J.LEAGUE divisions. */
const JLEAGUE_2026_27_DIVISION_KEYS = [
  'football_j1_2026_27',
  'football_j2_2026_27',
  'football_j3_2026_27',
];

/**
 * NPB 2026 first-team season: six Central and six Pacific clubs.
 * Source: NPB official 2026 final standings and team index.
 * Starts as review per the All-Sports Season Rollover Policy.
 */
const NPB_2026_SEASON_KEY = 'baseball_npb_2026';

const npb2026Membership = {
  competitionSeasonKey: NPB_2026_SEASON_KEY,
  seasonYear: 2026,
  competitionKey: 'baseball_npb',
  displayNameJa: '2026年度 セ・パ公式戦',
  membershipType: 'league',
  source: {
    official: [
      'https://npb.jp/bis/eng/2026/stats/std_c.html',
      'https://npb.jp/bis/eng/2026/stats/std_p.html',
      'https://npb.jp/teams/',
    ],
    reviewDocument: 'docs/npb-team-master-review.md',
  },
  groups: [
    {
      groupKey: 'central',
      displayNameJa: 'セントラル・リーグ',
      teamIds: NPB_CENTRAL_TEAM_IDS,
    },
    {
      groupKey: 'pacific',
      displayNameJa: 'パシフィック・リーグ',
      teamIds: NPB_PACIFIC_TEAM_IDS,
    },
  ],
  teamIdStatuses: confirmedStatuses([
    ...NPB_CENTRAL_TEAM_IDS,
    ...NPB_PACIFIC_TEAM_IDS,
  ]),
  status: 'review',
  seedable: false,
};

const competitionSeasonMemberships = [
  {
    competitionSeasonKey: 'football_j2_j3_2026_hyakunen',
    seasonYear: 2026,
    competitionKey: 'football_j2_j3_special',
    displayNameJa: '明治安田Ｊ２・Ｊ３百年構想リーグ',
    membershipType: 'special_tournament',
    source: {
      official: [
        'https://www.jleague.jp/special/2026specialseason/j2-j3/',
        'https://www.jleague.jp/standings/j2j3/',
      ],
      reviewDocument: 'docs/current-j2-j3-season-membership-review.md',
    },
    groups: [
      {
        groupKey: 'east_a',
        displayNameJa: 'EAST-A',
        teamIds: [
          'vegalta_sendai',
          'shonan_bellmare',
          'blaublitz_akita',
          'sc_sagamihara',
          'yokohama_fc',
          'montedio_yamagata',
          'thespa_gunma',
          'tochigi_city',
          'tochigi_sc',
          'vanraure_hachinohe',
        ],
      },
      {
        groupKey: 'east_b',
        displayNameJa: 'EAST-B',
        teamIds: [
          'ventforet_kofu',
          'iwaki_fc',
          'rb_omiya_ardija',
          'hokkaido_consadole_sapporo',
          'fujieda_myfc',
          'fc_gifu',
          'matsumoto_yamaga',
          'jubilo_iwata',
          'fukushima_united',
          'ac_nagano_parceiro',
        ],
      },
      {
        groupKey: 'west_a',
        displayNameJa: 'WEST-A',
        teamIds: [
          'kataller_toyama',
          'tokushima_vortis',
          'albirex_niigata',
          'kochi_united',
          'ehime_fc',
          'zweigen_kanazawa',
          'fc_osaka',
          'fc_imabari',
          'nara_club',
          'kamatamare_sanuki',
        ],
      },
      {
        groupKey: 'west_b',
        displayNameJa: 'WEST-B',
        teamIds: [
          'tegevajaro_miyazaki',
          'sagan_tosu',
          'kagoshima_united',
          'renofa_yamaguchi',
          'roasso_kumamoto',
          'oita_trinita',
          'gainare_tottori',
          'giravanz_kitakyushu',
          'reilac_shiga',
          'fc_ryukyu',
        ],
      },
    ],
    teamIdStatuses: FOOTBALL_J2_J3_2026_HYAKUNEN_TEAM_ID_STATUSES,
    status: 'seedable',
    seedable: true,
  },
  jleague202627Division(
    'football_j1',
    '2026/27 明治安田Ｊ１リーグ',
    JLEAGUE_2026_27_J1_TEAM_IDS,
  ),
  jleague202627Division(
    'football_j2',
    '2026/27 明治安田Ｊ２リーグ',
    JLEAGUE_2026_27_J2_TEAM_IDS,
  ),
  jleague202627Division(
    'football_j3',
    '2026/27 明治安田Ｊ３リーグ',
    JLEAGUE_2026_27_J3_TEAM_IDS,
  ),  npb2026Membership,
];

function listCompetitionSeasonMembershipKeys() {
  return [
    ...competitionSeasonMemberships,
    ...jLeagueMembershipScaffolds,
  ].map((membership) => membership.competitionSeasonKey);
}

module.exports = {
  JLEAGUE_2026_27_DIVISION_KEYS,
  NPB_2026_SEASON_KEY,
  competitionSeasonMemberships,
  jLeagueMembershipScaffolds,
  listCompetitionSeasonMembershipKeys,
};
