# Rival64 product backlog

## Faster play
- Test queued moves during prolonged mobile network outages. Same-tab reload was verified with two local browser sessions.
- Test clock drift and input latency under slow mobile connections. Replace polling with push updates for bullet.
- Test keyboard navigation with screen readers.

- Test rapid taps during online move acknowledgements on physical phones.

## Training
- Expand opening branches, verify endgames with tablebases and sync repertoire and lesson progress across devices.
- Calibrate grades by strength and validate sacrifice detection against annotated games.
- Compare paired opening lab games at their first major evaluation swing.
- Measure seven-day recall with changed move orders, time to solve and recurring opening errors.

## Community
- Platform-wide spectator directory. Verify tournament board refresh with multiple live games.
- Add series-wide standings and scheduled reminders for weekly editions.
- Assign trusted reviewers with RIVAL64_MODERATORS (comma-separated internal account names). Migrate historical reports, add enforcement and independent appeal review, extend blocking and notifications.

## Cross-device checks
- Verify Google sign-in and touch on physical Android devices.
- Audit announcements and contrast throughout the app.

## Priorities for competing with Chess.com
1. Measure tap-to-highlight and opponent-move delivery at the 95th percentile on real phones.
2. Keep unlimited review free. Explain threats and show a playable refutation for each mistake.
3. Turn repeated opening errors into weekly personal drills and track recall.
4. Show queue estimates, reconnect quality and transparent fair-play outcomes.
5. Add live club broadcasts with commentary, season rankings and scheduled invites.
6. Offer portable annotated PGN exports and accessible guided lessons.

See [completed changes](CHANGELOG.md).

## Mobile release
- Build and test SwiftUI on macOS, configure Apple signing and distribute via TestFlight. Replace browser gameplay with native boards on both platforms. Test account continuity and accessibility.
- Extend opening lessons into branching explanations and track repeated errors across games.
