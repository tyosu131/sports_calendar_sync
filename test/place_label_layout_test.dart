import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:sports_calendar_sync/core/config/display_language_setting.dart';
import 'package:sports_calendar_sync/domain/models/game.dart';
import 'package:sports_calendar_sync/presentation/widgets/game_card.dart';

Game _game({String key = 'football_j1', String? home, String? away}) => Game(
  id: 'g',
  leagueId: 'l',
  competitionKey: key,
  homeTeamId: home,
  homeTeamNameJa: '鹿島アントラーズ',
  homeTeamNameEn: 'Kashima Antlers',
  awayTeamId: away,
  awayTeamNameJa: 'ガンバ大阪',
  awayTeamNameEn: 'Gamba Osaka',
  startTimeUtc: Timestamp.fromDate(DateTime.utc(2026, 10, 17, 10)),
  startTimeJst: '2026-10-17 19:00',
  timezone: 'UTC',
  status: GameStatus.scheduled,
);

Future<void> _pump(
  WidgetTester t,
  Game g,
  List<String> persp, {
  double width = 320,
  double scale = 1,
  Brightness b = Brightness.light,
}) async {
  await t.binding.setSurfaceSize(Size(width, 700));
  addTearDown(() => t.binding.setSurfaceSize(null));
  await t.pumpWidget(
    MaterialApp(
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF1565C0),
          brightness: b,
        ),
      ),
      home: MediaQuery(
        data: MediaQueryData(
          size: Size(width, 700),
          textScaler: TextScaler.linear(scale),
        ),
        child: Scaffold(
          body: ListView(
            children: [GameCard(game: g, perspectiveTeamIds: persp)],
          ),
        ),
      ),
    ),
  );
  await t.pumpAndSettle();
}

double _contrast(Color a, Color b) {
  final la = a.computeLuminance(), lb = b.computeLuminance();
  final hi = la > lb ? la : lb, lo = la > lb ? lb : la;
  return (hi + 0.05) / (lo + 0.05);
}

void main() {
  setUpAll(() => initializeDateFormatting('ja'));
  tearDown(() => displayLanguageMode.value = DisplayLanguageMode.auto);

  testWidgets('English UI shows Home / Away', (t) async {
    displayLanguageMode.value = DisplayLanguageMode.english;
    await _pump(t, _game(home: 'a', away: 'b'), ['a', 'b'], width: 390);
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('Away'), findsOneWidget);
    expect(find.text('アウェイ'), findsNothing);
  });

  for (final scale in [1.0, 1.5, 2.0, 3.0]) {
    for (final b in Brightness.values) {
      testWidgets('320px, x$scale text, $b: both labels fit, readable', (
        t,
      ) async {
        await _pump(
          t,
          _game(home: 'a', away: 'b'),
          ['a', 'b'],
          scale: scale,
          b: b,
        );
        expect(t.takeException(), isNull);
        final scheme = Theme.of(t.element(find.byType(GameCard))).colorScheme;
        expect(
          _contrast(scheme.onPrimaryContainer, scheme.primaryContainer),
          greaterThanOrEqualTo(4.5),
        );
        expect(
          _contrast(scheme.onTertiaryContainer, scheme.tertiaryContainer),
          greaterThanOrEqualTo(4.5),
        );
        final home = t.getRect(find.text('ホーム'));
        final away = t.getRect(find.text('アウェイ'));
        expect(home.overlaps(away), isFalse);
        expect(away.right, lessThanOrEqualTo(320));
      });
    }
  }

  testWidgets('NFL home/away still labelled; UFC has none', (t) async {
    await _pump(t, _game(key: 'nfl', home: 'a', away: 'b'), ['b'], width: 390);
    expect(find.text('アウェイ'), findsOneWidget);
    expect(find.text('ホーム'), findsNothing);
    await _pump(t, _game(key: 'mma_ufc', home: 'a', away: 'b'), [
      'a',
      'b',
    ], width: 390);
    expect(find.text('ホーム'), findsNothing);
    expect(find.text('アウェイ'), findsNothing);
  });
}
