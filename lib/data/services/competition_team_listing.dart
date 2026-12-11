import '../../domain/models/competition_season_membership.dart';
import '../../domain/models/team.dart';
import '../../domain/policies/competition_season_membership_policy.dart';
import '../repositories/competition_membership_repository.dart';
import '../repositories/team_repository.dart';

/// How league team lists were resolved.
enum CompetitionTeamListingSource {
  /// Team IDs came from a readable competition-season membership document.
  canonicalSeasonMembership,

  /// No readable membership exists; team master `competitionKey` / `sportKey`
  /// queries were used. Temporary until membership is seeded for that league.
  legacyTeamDocumentCompatibility,
}

/// One heading and its teams, from a membership's `groups` (for example
/// セントラル・リーグ / パシフィック・リーグ).
class CompetitionTeamSection {
  const CompetitionTeamSection({
    required this.groupKey,
    required this.displayNameJa,
    required this.teams,
  });

  final String groupKey;
  final String displayNameJa;
  final List<Team> teams;
}

class CompetitionTeamListingResult {
  const CompetitionTeamListingResult({
    required this.teams,
    required this.source,
    this.sections = const [],
  });

  final List<Team> teams;
  final CompetitionTeamListingSource source;

  /// Grouped view of [teams]. Empty unless the membership has two or more
  /// groups; the flat [teams] list stays the source for everything else.
  final List<CompetitionTeamSection> sections;
}

/// Resolves teams for one registry competition without treating legacy team
/// fields as canonical membership.
class CompetitionTeamListingService {
  CompetitionTeamListingService({
    required TeamRepository teamRepository,
    required CompetitionMembershipRepository membershipRepository,
  }) : _teams = teamRepository,
       _memberships = membershipRepository;

  final TeamRepository _teams;
  final CompetitionMembershipRepository _memberships;

  Future<CompetitionTeamListingResult> listTeams(String competitionKey) async {
    final key = competitionKey.trim();
    if (key.isEmpty) {
      return const CompetitionTeamListingResult(
        teams: [],
        source: CompetitionTeamListingSource.legacyTeamDocumentCompatibility,
      );
    }

    final membership = await _memberships.findReadableMembershipForCompetition(
      key,
    );
    if (membership != null) {
      final ids = teamIdsForMembership(membership);
      if (ids.isNotEmpty) {
        final loaded = await _teams.fetchTeamsByIds(ids);
        final byId = {for (final team in loaded) team.id: team};
        final ordered = [
          for (final id in ids)
            if (byId.containsKey(id)) byId[id]!,
        ]..sort((a, b) => a.nameJa.compareTo(b.nameJa));
        return CompetitionTeamListingResult(
          teams: ordered,
          source: CompetitionTeamListingSource.canonicalSeasonMembership,
          sections: _sections(membership.groups, byId),
        );
      }
    }

    final legacy = await _teams.fetchTeams(competitionKey: key);
    final scoped = [
      for (final team in legacy)
        if (teamMatchesCompetitionScope(team, key)) team,
    ];
    return CompetitionTeamListingResult(
      teams: scoped,
      source: CompetitionTeamListingSource.legacyTeamDocumentCompatibility,
    );
  }

  static List<CompetitionTeamSection> _sections(
    List<CompetitionSeasonMembershipGroup>? groups,
    Map<String, Team> byId,
  ) {
    if (groups == null || groups.length < 2) return const [];
    final sections = <CompetitionTeamSection>[];
    for (final group in groups) {
      final teams = [
        for (final id in group.teamIds)
          if (byId.containsKey(id)) byId[id]!,
      ]..sort((a, b) => a.nameJa.compareTo(b.nameJa));
      if (teams.isEmpty) continue;
      sections.add(
        CompetitionTeamSection(
          groupKey: group.groupKey,
          displayNameJa: group.displayNameJa,
          teams: List.unmodifiable(teams),
        ),
      );
    }
    return sections.length < 2 ? const [] : List.unmodifiable(sections);
  }
}
