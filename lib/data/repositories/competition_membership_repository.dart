import 'package:cloud_firestore/cloud_firestore.dart';

import '../../core/utils/app_constants.dart';
import '../../domain/models/competition_season_membership.dart';
import '../../domain/policies/competition_season_membership_policy.dart';

/// Read-only access to competition-season membership documents.
abstract class CompetitionMembershipRepository {
  /// Returns the best readable membership for [competitionKey], if any.
  Future<CompetitionSeasonMembership?> findReadableMembershipForCompetition(
    String competitionKey,
  );
}

class FirestoreCompetitionMembershipRepository
    implements CompetitionMembershipRepository {
  FirestoreCompetitionMembershipRepository({FirebaseFirestore? firestore})
    : _firestore = firestore ?? FirebaseFirestore.instance;

  final FirebaseFirestore _firestore;

  CollectionReference<Map<String, dynamic>> get _memberships => _firestore
      .collection(AppConstants.competitionSeasonMembershipsCollection);

  @override
  Future<CompetitionSeasonMembership?> findReadableMembershipForCompetition(
    String competitionKey,
  ) async {
    final key = competitionKey.trim();
    if (key.isEmpty) return null;

    // Query errors, including permission-denied, must propagate. A rules
    // failure is not the same as "no readable membership".
    final snapshot = await _memberships
        .where('competitionKey', isEqualTo: key)
        .get();

    CompetitionSeasonMembership? best;
    for (final doc in snapshot.docs) {
      // A malformed document fails the read. Skipping it would look like
      // "no membership" and fall through to the legacy team query.
      final parsed = CompetitionSeasonMembership.fromFirestore(
        doc.data(),
        doc.id,
      );
      if (!membershipIsReadable(parsed)) continue;
      if (best == null || parsed.seasonYear > best.seasonYear) {
        best = parsed;
      } else if (parsed.seasonYear == best.seasonYear &&
          parsed.competitionSeasonKey.compareTo(best.competitionSeasonKey) >
              0) {
        best = parsed;
      }
    }
    return best;
  }
}

/// Sample memberships mirror reviewed local data only. No invented rosters.
///
/// The 2026/27 J.LEAGUE division lists are copied from
/// `functions/scripts/data/competitionSeasonMemberships.js`; a test keeps the
/// two in step. Only clubs present in the sample team repository are shown.
/// The functions data keeps them as `review` until a human approves seeding;
/// the sample previews them in their approved, readable state.
class SampleCompetitionMembershipRepository
    implements CompetitionMembershipRepository {
  static const _memberships = <CompetitionSeasonMembership>[
    CompetitionSeasonMembership(
      competitionSeasonKey: 'football_j1_2026_27',
      competitionKey: 'football_j1',
      seasonYear: 2026,
      displayNameJa: '2026/27 明治安田Ｊ１リーグ',
      membershipType: 'league',
      status: 'seedable',
      seedable: true,
      memberTeamIds: [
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
      ],
    ),
    CompetitionSeasonMembership(
      competitionSeasonKey: 'football_j2_2026_27',
      competitionKey: 'football_j2',
      seasonYear: 2026,
      displayNameJa: '2026/27 明治安田Ｊ２リーグ',
      membershipType: 'league',
      status: 'seedable',
      seedable: true,
      memberTeamIds: [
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
      ],
    ),
    CompetitionSeasonMembership(
      competitionSeasonKey: 'football_j3_2026_27',
      competitionKey: 'football_j3',
      seasonYear: 2026,
      displayNameJa: '2026/27 明治安田Ｊ３リーグ',
      membershipType: 'league',
      status: 'seedable',
      seedable: true,
      memberTeamIds: [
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
      ],
    ),
    CompetitionSeasonMembership(
      competitionSeasonKey: 'football_j2_j3_2026_hyakunen',
      competitionKey: 'football_j2_j3_special',
      seasonYear: 2026,
      displayNameJa: '明治安田Ｊ２・Ｊ３百年構想リーグ',
      membershipType: 'special_tournament',
      status: 'seedable',
      seedable: true,
      groups: [
        CompetitionSeasonMembershipGroup(
          groupKey: 'east_a',
          displayNameJa: 'EAST-A',
          teamIds: ['vegalta_sendai', 'jubilo_iwata'],
        ),
      ],
    ),
  ];

  /// Every sample membership, for contract tests.
  static List<CompetitionSeasonMembership> get all =>
      List<CompetitionSeasonMembership>.unmodifiable(_memberships);

  @override
  Future<CompetitionSeasonMembership?> findReadableMembershipForCompetition(
    String competitionKey,
  ) async {
    CompetitionSeasonMembership? best;
    for (final membership in _memberships) {
      if (membership.competitionKey != competitionKey) continue;
      if (!membershipIsReadable(membership)) continue;
      if (best == null || membership.seasonYear > best.seasonYear) {
        best = membership;
      }
    }
    return best;
  }
}
