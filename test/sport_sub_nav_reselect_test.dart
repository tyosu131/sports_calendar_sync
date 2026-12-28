import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:sports_calendar_sync/presentation/widgets/sport_sub_nav_bar.dart';

void main() {
  Future<void> pumpBar(
    WidgetTester tester,
    ValueNotifier<int> index,
    VoidCallback? onHome,
  ) {
    return tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          bottomNavigationBar: SportSubNavBar(
            selectedIndex: index,
            onHomeReselected: onHome,
          ),
        ),
      ),
    );
  }

  testWidgets('tapping ホーム while selected calls onHomeReselected', (
    tester,
  ) async {
    final index = ValueNotifier<int>(0);
    addTearDown(index.dispose);
    var calls = 0;
    await pumpBar(tester, index, () => calls++);

    await tester.tap(find.byKey(const ValueKey('sport-sub-nav-home')));
    await tester.pump();

    expect(calls, 1);
    expect(index.value, 0);
  });

  testWidgets('switching from リーグ to ホーム only changes the tab', (tester) async {
    final index = ValueNotifier<int>(1);
    addTearDown(index.dispose);
    var calls = 0;
    await pumpBar(tester, index, () => calls++);

    await tester.tap(find.byKey(const ValueKey('sport-sub-nav-home')));
    await tester.pump();

    expect(calls, 0);
    expect(index.value, 0);
  });

  testWidgets('tapping リーグ while selected does not go Home', (tester) async {
    final index = ValueNotifier<int>(1);
    addTearDown(index.dispose);
    var calls = 0;
    await pumpBar(tester, index, () => calls++);

    await tester.tap(find.byKey(const ValueKey('sport-sub-nav-leagues')));
    await tester.pump();

    expect(calls, 0);
    expect(index.value, 1);
  });
}
