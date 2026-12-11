import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sports_calendar_sync/data/providers/auth_providers.dart';
import 'package:sports_calendar_sync/data/providers/game_providers.dart';
import 'package:sports_calendar_sync/data/providers/repository_providers.dart';
import 'package:sports_calendar_sync/data/providers/team_providers.dart';
import 'package:sports_calendar_sync/data/repositories/user_repository.dart';
import 'package:sports_calendar_sync/data/services/competition_team_listing.dart';
import 'package:sports_calendar_sync/domain/models/game.dart';
import 'package:sports_calendar_sync/domain/models/team.dart';
import 'package:sports_calendar_sync/presentation/screens/league_teams_screen.dart';

Team _npb(String id, String nameJa) => Team(
  id: id,
  nameEn: id,
  nameJa: nameJa,
  leagueId: 'npb',
  competitionKey: 'baseball_npb',
);

Future<void> _pump(
  WidgetTester tester, {
  required List<Team> teams,
  required List<CompetitionTeamSection> sections,
}) async {
  final users = SampleUserRepository();
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        userRepositoryProvider.overrideWith((ref) => users),
        userProfileProvider.overrideWith(
          (ref) => users.watchProfile(SampleUserRepository.sampleUid),
        ),
        teamsByCompetitionProvider.overrideWith((ref, key) async => teams),
        teamSectionsByCompetitionProvider.overrideWith(
          (ref, key) async => sections,
        ),
        upcomingGamesForTeamIdsProvider.overrideWith(
          (ref, key) async => const <Game>[],
        ),
      ],
      child: const MaterialApp(
        locale: Locale('ja', 'JP'),
        localizationsDelegates: [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        supportedLocales: [Locale('ja', 'JP')],
        home: LeagueTeamsScreen(competitionKey: 'baseball_npb'),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  final giants = _npb('yomiuri_giants', '読売ジャイアンツ');
  final tigers = _npb('hanshin_tigers', '阪神タイガース');
  final buffaloes = _npb('orix_buffaloes', 'オリックス・バファローズ');

  testWidgets('grouped league shows a heading above each group', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(390, 1600));
    addTearDown(() => tester.binding.setSurfaceSize(null));

    await _pump(
      tester,
      teams: [tigers, giants, buffaloes],
      sections: [
        CompetitionTeamSection(
          groupKey: 'central',
          displayNameJa: 'セントラル・リーグ',
          teams: [tigers, giants],
        ),
        CompetitionTeamSection(
          groupKey: 'pacific',
          displayNameJa: 'パシフィック・リーグ',
          teams: [buffaloes],
        ),
      ],
    );

    expect(
      find.byKey(const ValueKey('league-section-central')),
      findsOneWidget,
    );
    expect(find.text('セントラル・リーグ'), findsOneWidget);
    expect(find.text('パシフィック・リーグ'), findsOneWidget);

    final central = tester.getTopLeft(
      find.byKey(const ValueKey('league-section-central')),
    );
    final pacific = tester.getTopLeft(
      find.byKey(const ValueKey('league-section-pacific')),
    );
    final giantsCard = tester.getTopLeft(
      find.byKey(const ValueKey('league-team-card-yomiuri_giants')),
    );
    final buffaloesCard = tester.getTopLeft(
      find.byKey(const ValueKey('league-team-card-orix_buffaloes')),
    );
    expect(central.dy, lessThan(giantsCard.dy));
    expect(giantsCard.dy, lessThan(pacific.dy));
    expect(pacific.dy, lessThan(buffaloesCard.dy));
    expect(tester.takeException(), isNull);
  });

  testWidgets('league without groups keeps the plain grid', (tester) async {
    await _pump(tester, teams: [tigers, giants], sections: const []);

    expect(find.byType(GridView), findsOneWidget);
    expect(find.text('セントラル・リーグ'), findsNothing);
    expect(
      find.byKey(const ValueKey('league-team-card-yomiuri_giants')),
      findsOneWidget,
    );
  });
}
