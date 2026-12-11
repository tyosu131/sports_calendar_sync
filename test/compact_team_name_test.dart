import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sports_calendar_sync/domain/models/game.dart';
import 'package:sports_calendar_sync/domain/policies/club_presentation_data.dart';
import 'package:sports_calendar_sync/domain/policies/team_display_name_policy.dart';

Game _game({
  required String competition,
  required String homeJa,
  required String awayJa,
  String? homeEn,
  String? awayEn,
  String? homeTeamId,
}) => Game(
  id: 'game',
  leagueId: 'league',
  competitionKey: competition,
  homeTeamId: homeTeamId,
  homeTeamNameJa: homeJa,
  awayTeamNameJa: awayJa,
  homeTeamNameEn: homeEn,
  awayTeamNameEn: awayEn,
  startTimeUtc: Timestamp.fromDate(DateTime.utc(2026, 9, 19, 9)),
  startTimeJst: '2026-09-19 18:00',
  timezone: 'UTC',
  status: GameStatus.scheduled,
);

void main() {
  test('every J.League club in the catalog has a reviewed short name', () {
    final jleague = clubPresentationEntries
        .where((entry) => entry.nameJa.isNotEmpty && entry.nameJa != 'アーセナル')
        .toList();
    expect(jleague, hasLength(60));
    for (final entry in jleague) {
      expect(entry.shortNameJa.trim(), isNotEmpty, reason: entry.nameJa);
      expect(
        entry.shortNameJa.length,
        lessThanOrEqualTo(entry.nameJa.length),
        reason: entry.nameJa,
      );
    }
    final shortNames = jleague.map((entry) => entry.shortNameJa).toList();
    expect(shortNames.toSet(), hasLength(shortNames.length));
  });

  test('overseas catalog entries carry no invented short name', () {
    for (final entry in clubPresentationEntries.where(
      (entry) => entry.nameJa.isEmpty || entry.nameJa == 'アーセナル',
    )) {
      expect(entry.shortNameJa, isEmpty, reason: entry.nameEn);
    }
  });

  test('domestic compact names use J.League official short names', () {
    final value = _game(
      competition: 'football_j1',
      homeJa: '川崎フロンターレ',
      awayJa: 'ガンバ大阪',
      homeEn: 'Kawasaki Frontale',
      awayEn: 'Gamba Osaka',
      homeTeamId: 'kawasaki_frontale',
    );
    expect(teamDisplayNames.compactHomeName(value), '川崎Ｆ');
    expect(teamDisplayNames.compactAwayName(value), 'Ｇ大阪');
  });

  test('provider English names resolve to the same short name', () {
    final value = _game(
      competition: 'football_j_league_cup',
      homeJa: 'Yokohama F. Marinos',
      awayJa: 'Tokyo Verdy',
      homeEn: 'Yokohama F. Marinos',
      awayEn: 'Tokyo Verdy',
    );
    expect(teamDisplayNames.compactHomeName(value), '横浜FM');
    expect(teamDisplayNames.compactAwayName(value), '東京Ｖ');
  });

  test('English display competitions keep the full name', () {
    final value = _game(
      competition: 'football_premier',
      homeJa: 'アーセナル',
      awayJa: 'チェルシー',
      homeEn: 'Arsenal',
      awayEn: 'Chelsea',
      homeTeamId: 'arsenal',
    );
    expect(teamDisplayNames.compactHomeName(value), 'Arsenal');
    expect(teamDisplayNames.compactAwayName(value), 'Chelsea');
  });

  test('unknown domestic clubs keep the full name', () {
    expect(
      teamDisplayNames.compactName('架空ユナイテッド', competitionKey: 'football_j1'),
      '架空ユナイテッド',
    );
  });

  test('non-football competitions keep the full name', () {
    expect(
      teamDisplayNames.compactName(
        'Yomiuri Giants',
        competitionKey: 'baseball_npb',
      ),
      'Yomiuri Giants',
    );
  });
}
