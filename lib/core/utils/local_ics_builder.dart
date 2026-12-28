import '../../domain/models/game.dart';
import '../../domain/policies/competition_display_policy.dart';
import '../../domain/policies/team_display_name_policy.dart';

/// Builds a local, copyable iCalendar document for Free MVP flows.
///
/// This is intentionally local-only: it does not publish a URL, call Cloud
/// Functions, or write any backend state.  The data model carries no
/// authoritative end time, so every event gets the same fixed display block
/// ([eventBlockDuration]) that the server ICS feed and Google Calendar events
/// use. It only reserves time on the calendar; it is not a match duration.
class LocalIcsBuilder {
  const LocalIcsBuilder._();

  /// Must equal `SYNTHETIC_EVENT_DURATION_MS` in `functions/src/calendar/eventDuration.ts`.
  static const eventBlockDuration = Duration(hours: 2);

  static const _uidDomain = 'sports-calendar-sync.local';
  static const _prodId = '-//sports_calendar_sync//Free MVP Local ICS//EN';

  static String buildForTeam({
    required String teamId,
    required Iterable<Game> games,
    DateTime? generatedAtUtc,
  }) {
    final dtStamp = _formatUtc(generatedAtUtc ?? DateTime.now().toUtc());
    final sortedGames = games.toList()
      ..sort(
        (a, b) => a.startTimeUtcDateTime.compareTo(b.startTimeUtcDateTime),
      );

    final lines = <String>[
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:$_prodId',
      'CALSCALE:GREGORIAN',
      'X-WR-CALNAME:${_escapeText('sports_calendar_sync $teamId')}',
      'X-WR-TIMEZONE:Asia/Tokyo',
      for (final game in sortedGames) ..._eventLines(game, dtStamp),
      'END:VCALENDAR',
    ];

    return '${lines.join('\r\n')}\r\n';
  }

  static List<String> _eventLines(Game game, String dtStamp) {
    return [
      'BEGIN:VEVENT',
      'UID:${_escapeText('${game.id}@$_uidDomain')}',
      'DTSTAMP:$dtStamp',
      'DTSTART:${_formatUtc(game.startTimeUtcDateTime)}',
      'DTEND:${_formatUtc(game.startTimeUtcDateTime.add(eventBlockDuration))}',
      'SUMMARY:${_escapeText(_summaryFor(game))}',
      'DESCRIPTION:${_escapeText(_descriptionFor(game))}',
      'LOCATION:${_escapeText(teamDisplayNames.venueName(game) ?? '')}',
      'END:VEVENT',
    ];
  }

  static String _summaryFor(Game game) {
    final competition = CompetitionDisplayPolicy.forKey(game.competitionKey);
    final prefix = competition == null ? '' : '[${competition.compact}] ';
    return '$prefix${teamDisplayNames.homeName(game)} vs '
        '${teamDisplayNames.awayName(game)}';
  }

  static String _descriptionFor(Game game) {
    final lines = <String>[
      'sports_calendar_sync Free MVP local ICS',
      'Status: ${_statusLabel(game.status)}',
      if (_scoreFor(game) != null) 'Score: ${_scoreFor(game)}',
      if (game.competitionKey != null) 'Competition: ${game.competitionKey}',
      if (game.competitionSeasonKey != null)
        'Competition season: ${game.competitionSeasonKey}',
      'Source: local sample-mode generation',
    ];

    return lines.join('\n');
  }

  static String _statusLabel(GameStatus status) {
    return switch (status) {
      GameStatus.scheduled => 'scheduled',
      GameStatus.live => 'live',
      GameStatus.finished => 'finished',
      GameStatus.postponed => 'postponed',
      GameStatus.cancelled => 'cancelled',
    };
  }

  static String? _scoreFor(Game game) {
    final homeScore = game.homeScore;
    final awayScore = game.awayScore;
    if (homeScore == null || awayScore == null) {
      return null;
    }
    return '$homeScore - $awayScore';
  }

  static String _formatUtc(DateTime value) {
    final utc = value.toUtc();
    String twoDigits(int number) => number.toString().padLeft(2, '0');

    return '${utc.year.toString().padLeft(4, '0')}'
        '${twoDigits(utc.month)}'
        '${twoDigits(utc.day)}T'
        '${twoDigits(utc.hour)}'
        '${twoDigits(utc.minute)}'
        '${twoDigits(utc.second)}Z';
  }

  static String _escapeText(String value) {
    return value
        .replaceAll('\r\n', '\n')
        .replaceAll('\r', '\n')
        .replaceAll(r'\', r'\\')
        .replaceAll('\n', r'\n')
        .replaceAll(',', r'\,')
        .replaceAll(';', r'\;');
  }
}
